/**
 * What makes the grid table an INFINITE LIST — everything decided by where
 * its rows are scrolled to. AG Grid scrolls and renders the rows; this hook
 * asks the grid where it stands (its API: never its DOM, which a version of
 * the grid is free to change) and says what the `infinite-table` contract
 * says:
 *
 *  - MORE (a list that appends): `more` once the end of the rows held is
 *    within reach of the view — in view, or no more than `fetchAhead` rows
 *    under it — and the server has more: once per set of rows, never while
 *    loading.
 *  - WINDOWED: the rows held are a slice of the list. `window` is emitted
 *    AHEAD OF TIME for the batch after the slice (or before it), and for a
 *    slice AROUND the rows in view when they are not among the ones held —
 *    the table kit's `sliceRequest`, over the same window of rows the antd
 *    list renders (twice the view), so both lists ask at the same rows.
 *  - POSITION (the port, when bound): the first row in view is emitted as
 *    the grid scrolls (`position-changed`), and a position written by
 *    something else scrolls the grid there.
 *
 * Every row is `ROW_HEIGHT` tall — the grid is told so —, which makes a
 * row's place arithmetic; with `wrapCells` a row is as tall as its text, and
 * the rows in view are read from where the grid placed the ones it rendered.
 */
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import type { GridApi, GridReadyEvent } from "ag-grid-community";
import type { Emit, PortDefinition, ReadableStore } from "@wirework/schema";
import type { TableRow } from "@wirework/widget-contracts";
import {
  headingOf,
  rowPosition,
  rowWindow,
  sliceRequest,
  type Heading,
  type SliceRequest,
} from "@wirework/antd-widgets/table-kit";
import type { GridTableEvents } from "./ag-grid-table";
import { ROW_HEIGHT, rowsInView, sidewaysBar, type GridRow } from "./rows";

/** What the list is, as the store says it now. */
export interface ListState {
  rows: TableRow[];
  loading: boolean;
  /** The rows the server has, or — a list that goes on — the rows known so far. */
  total: number | undefined;
  /** The list goes on past the total: its end is not known yet. */
  open: boolean;
  /** Where the rows held begin in the whole list (a windowed list's slice). */
  offset: number;
  /** The rows the grid shows: the whole list's, blank places included. */
  count: number;
  windowed: boolean;
  fetchAhead: number;
  /** The height the settings give the list, px — what stands in for a view not laid out yet. */
  height: number;
  /** `wrapCells`: the rows are not one height. */
  wrap: boolean;
  /** Whether the header's and the rows' real heights are wanted (`heightMode: "max"`). */
  measured: boolean;
  /** The least width the columns need, px: in a narrower box the grid scrolls sideways. */
  needs: number;
}

/** How tall the grid's header and its rows together really are, and the sideways scrollbar under them when it takes room, px. */
export interface GridContent {
  header: number;
  rows: number;
  bar: number;
}

/**
 * How thick this browser's scrollbars are when they TAKE room — 0 where they are drawn over the content. Measured
 * once, on a box nobody sees: what a box that must scroll loses of its inside.
 */
/** The grid's own border, left and right together, px. */
const GRID_BORDERS = 2;

let measuredBar: number | undefined;
function scrollbarSize(): number {
  if (measuredBar !== undefined) return measuredBar;
  if (typeof document === "undefined") return 0;
  const probe = document.createElement("div");
  probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll";
  document.body.append(probe);
  measuredBar = probe.offsetHeight - probe.clientHeight;
  probe.remove();
  return measuredBar;
}

/** What the grid is given: the hook hears of the grid through its own events. */
export interface GridScrollView {
  onGridReady: (event: GridReadyEvent<GridRow>) => void;
  /** The grid showed its first rows: from then on it can be told where to stand. */
  onFirstDataRendered: () => void;
  /** The rows were scrolled, or the grid became taller or shorter: look, a frame later at most. */
  onBodyScroll: () => void;
  onGridSizeChanged: () => void;
  /** The header's and the rows' real heights, once measured — only while the list asks for them. */
  content: GridContent | undefined;
}

export function useGridScroll(
  store: ReadableStore,
  emit: Emit<Pick<GridTableEvents, "more" | "window" | "position-changed">>,
  /** The box the grid is in: its header is found there, by its role. */
  boxRef: RefObject<HTMLElement | null>,
  /** Whether the page's reactions are bound: nothing is emitted before (the table's `load` is the first). */
  announced: boolean,
  list: ListState,
  positionPath: string | undefined,
  positionPort: PortDefinition<number>,
): GridScrollView {
  const state = useRef(list);
  useEffect(() => {
    state.current = list;
  });

  const grid = useRef<GridApi<GridRow> | null>(null);
  const [shown, setShown] = useState(false);
  /** Which way the rows were last scrolled: the page's own mark asks only for the batch on that way. */
  const moved = useRef<{ top: number; heading: Heading | undefined }>({ top: 0, heading: undefined });
  /** Where the list was last said to stand. */
  const stands = useRef<{ position: number; visible: number } | undefined>(undefined);
  /** The slice last asked for and the rows it was asked with; the row a slice was last asked AROUND. */
  const wanted = useRef<{ rows: TableRow[]; request: SliceRequest } | undefined>(undefined);
  const around = useRef<number | undefined>(undefined);
  /** The rows a `more` was emitted for: the same rows never ask twice. */
  const asked = useRef<TableRow[] | undefined>(undefined);
  const follows = positionPath !== undefined;
  /** Whether the list has stood where the store says — the position port's first word is the store's. */
  const stood = useRef(false);
  const [content, setContent] = useState<GridContent | undefined>(undefined);

  const look = useCallback(() => {
    const api = grid.current;
    if (api === null || api.isDestroyed() || !announced) return;
    const now = state.current;
    const range = api.getVerticalPixelRange();
    const top = range.top;
    const height = range.bottom > range.top ? range.bottom - range.top : now.height;
    moved.current = { top, heading: headingOf(moved.current.top, top, moved.current.heading) };
    const { heading } = moved.current;

    // How tall the header and the rows really are — for a list as tall as its rows (`heightMode: "max"`): a title
    // that wraps makes the header taller, wrapped cells their rows. The grid knows where its last row ends; the
    // header is the row its header cells stand in.
    if (now.measured) {
      const lastRow = now.count === 0 ? undefined : api.getDisplayedRowAtIndex(now.count - 1);
      const header = boxRef.current?.querySelector("[role='columnheader']")?.closest<HTMLElement>("[role='row']");
      // A sideways scrollbar that TAKES room (not one drawn over the content) stands under the rows while the
      // columns need more than the box is wide: the box is that much taller, or it would cover the last row.
      const next = {
        rows: (lastRow?.rowTop ?? 0) + (lastRow?.rowHeight ?? 0),
        header: header?.offsetHeight ?? 0,
        // The grid inside the box has a line of its own at either side: its columns have that much less room.
        bar: sidewaysBar((boxRef.current?.clientWidth ?? 0) - GRID_BORDERS, now.needs, scrollbarSize()),
      };
      setContent((last) =>
        last?.rows === next.rows && last.header === next.header && last.bar === next.bar ? last : next,
      );
    }

    // Where the list stands, the window of rows it asks by (twice the view, as the antd list renders), and how
    // many rows lie under the view. Arithmetic while every row is one height; with `wrapCells` a row is as tall
    // as its text, and the grid's own placing of the rows it rendered is read instead.
    let at: { position: number; visible: number };
    let view: { start: number; end: number };
    if (now.wrap) {
      const placed = api
        .getRenderedNodes()
        .flatMap((node) =>
          node.rowIndex === null || node.rowTop === null
            ? []
            : [{ index: node.rowIndex, top: node.rowTop, height: node.rowHeight ?? ROW_HEIGHT }],
        );
      const seen = rowsInView(placed, top, height);
      if (seen === undefined) return;
      const visible = seen.last - seen.first + 1;
      at = { position: seen.first, visible };
      const start = Math.max(0, seen.first - Math.floor(visible / 2));
      view = { start, end: Math.min(now.count, Math.max(seen.last + 1, start + 2 * visible)) };
    } else {
      at = rowPosition(top, height, ROW_HEIGHT, now.count);
      view = rowWindow({ scrollTop: top, boxHeight: height, rowHeight: ROW_HEIGHT, count: now.count, heading });
    }
    const under = now.count - (at.position + at.visible);

    // Nothing is said of where the list stands before it stood where the store says (`stood`): a position that
    // was there when the grid appeared would be written over with the top of a list not yet scrolled to it.
    if (follows && stood.current && now.count > 0) {
      if (stands.current?.position !== at.position || stands.current.visible !== at.visible) {
        stands.current = at;
        emit("position-changed", at);
      }
    }
    if (now.loading || now.total === undefined) return;

    if (!now.windowed) {
      // A list that appends: its end within reach, and the server has more (or does not know that it has not).
      const hasMore = now.rows.length < now.total || now.open;
      if (!hasMore || asked.current === now.rows) return;
      if (under > now.fetchAhead) return;
      asked.current = now.rows;
      emit("more", { offset: now.rows.length });
      return;
    }

    const request = sliceRequest(view, now.offset, now.rows.length, now.total, now.open, {
      rows: now.fetchAhead,
      heading,
    });
    if (request?.edge !== "around") around.current = undefined;
    if (request === undefined) return;
    // Once per set of rows and request; and a slice around the same row is not asked for twice in a row (a server
    // with fewer rows than it said would be asked for ever).
    const last = wanted.current;
    if (last?.rows === now.rows && last.request.offset === request.offset && last.request.edge === request.edge) return;
    if (request.edge === "around") {
      if (around.current === request.offset) return;
      around.current = request.offset;
    }
    wanted.current = { rows: now.rows, request };
    emit("window", request);
  }, [announced, follows, emit, boxRef]);

  // A frame after a scroll at most: a wheel scrolls many times a frame.
  const frame = useRef<number | undefined>(undefined);
  const looker = useRef(look);
  useEffect(() => {
    looker.current = look;
  }, [look]);
  const later = useCallback(() => {
    if (typeof requestAnimationFrame === "undefined") return;
    frame.current ??= requestAnimationFrame(() => {
      frame.current = undefined;
      looker.current();
    });
  }, []);
  useEffect(
    () => () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
      frame.current = undefined;
    },
    [],
  );

  // The list changed — other rows, a load ended, a total learned —, or the grid has just shown its rows: look
  // again, once the grid has laid them out.
  const { rows, loading, total, open, offset, count, windowed, fetchAhead } = list;
  useEffect(() => {
    later();
  }, [
    later,
    announced,
    shown,
    rows,
    loading,
    total,
    open,
    offset,
    count,
    windowed,
    fetchAhead,
    list.measured,
    list.needs,
  ]);

  // A header that grows or shrinks (a title that wraps, the filter row) is looked at again: the grid lays its
  // header out after it was told the columns, and says nothing when it is done.
  const { measured } = list;
  const empty = list.count === 0;
  useEffect(() => {
    const header = boxRef.current?.querySelector("[role='columnheader']")?.closest("[role='row']");
    if (!measured || header == null || typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(later);
    watch.observe(header);
    return () => watch.disconnect();
    // Looked for again when the grid first shows rows, and when a list gets its first or loses its last: the grid
    // has made its header by then, whenever that was.
  }, [boxRef, measured, shown, empty, announced, later]);

  // The position is LISTENED to, not rendered from: the list writes it on every frame of a scroll, and reading it
  // as state would render the whole table again for a number it has just said itself.
  useEffect(() => {
    if (positionPath === undefined || !shown) return undefined;
    const stand = () => {
      const api = grid.current;
      const position = store.getAs(positionPath, positionPort.value);
      const all = state.current.count;
      if (api === null || api.isDestroyed() || position === undefined || all === 0) return;
      if (position === stands.current?.position) return;
      stands.current = { position, visible: stands.current?.visible ?? 0 };
      // The grid puts the row at the top of its view — or, near the list's end, as near it as the rows allow.
      api.ensureIndexVisible(Math.min(position, all - 1), "top");
    };
    stand();
    stood.current = true;
    later();
    return store.subscribe(positionPath, stand);
  }, [store, positionPath, positionPort, shown, later]);

  const onGridReady = useCallback(
    (event: GridReadyEvent<GridRow>) => {
      grid.current = event.api;
      later();
    },
    [later],
  );
  const onFirstDataRendered = useCallback(() => setShown(true), []);

  return {
    onGridReady,
    onFirstDataRendered,
    onBodyScroll: later,
    onGridSizeChanged: later,
    content: list.measured ? content : undefined,
  };
}
