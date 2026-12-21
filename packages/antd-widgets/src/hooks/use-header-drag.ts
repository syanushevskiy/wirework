/**
 * A HEADER IS DRAGGED to move its column — the two antd tables' part of what
 * the grid table does with its own headers (doc/ADR/0007-row-window-and-header-filters.md,
 * "A header is dragged"): the column menu's order, changed where the columns
 * stand, without opening the menu. All of it is here (guidelines:
 * render-only components); the tables only show the columns in the order
 * this hook gives and spread what it gives for a column on its header cell.
 *
 *  - THE COLUMNS SWAP WHILE THE HEADER IS HELD, not when it is let go: once
 *    the pointer is a little way into another column, the dragged column
 *    takes that column's side of it — and the columns that changed places
 *    SLIDE there (use-column-slide.ts): the one from the left moves to the
 *    right, the one from the right to the left. Letting go only ends the
 *    drag: the columns stay as they stand.
 *  - BY WHERE THE POINTER IS ACROSS THE TABLE, whatever is under it: a
 *    header, a row of the column, the room two sliding columns leave
 *    between them. A hand does not keep to the header's line.
 *  - EARLY, by the side the column comes from (`passesColumn`): `SWAP_AT`
 *    of the header's width into it from the near edge — 15%, not the
 *    middle, which felt late. So the column just passed is often still
 *    under the pointer, deep enough to be passed back: it is not, until the
 *    pointer comes back behind where the two swapped — two columns never
 *    swap back and forth under a hand that holds still.
 *  - The order WHILE DRAGGED is this hook's own. It becomes the column
 *    state's (`reorder`: the menu lists it, Reset undoes it, a reload keeps
 *    it, `columns-changed` says it — once) when the header is LET GO,
 *    anywhere on the page. A drag GIVEN UP — Escape, or let go outside the
 *    window — puts the columns back where they stood, and nothing is kept.
 *    So is a drag the columns changed under (another answer of the server,
 *    another writer of the column state): its order names columns that are
 *    no longer the table's, and has no say.
 *  - Among its own: a pinned column moves among the ones pinned to its edge,
 *    the others among themselves — a pinned column stands at its edge
 *    whatever the order. Pinning is the menu's.
 *  - Only while the table has the column menu: an order nobody could reset
 *    is not kept, so without it no header is dragged. And only while every
 *    shown column has a property of its own: the order is kept by property,
 *    and two columns of one property cannot be told apart in it.
 *  - Never from a control: a press that began in a header's own field or
 *    button (the filter row's control, the filter icon) is that control's —
 *    text is selected there, nothing is dragged.
 *
 * It is the browser's own drag and drop on the header cell. A drag is the
 * POINTER's, and so is the column menu's own reordering (a drag of its
 * lines): the order cannot be changed by the keyboard alone, in either
 * place. What the header loses for it: its title is no longer selected as
 * text with the mouse.
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type DragEvent,
  type PointerEvent,
  type ThHTMLAttributes,
} from "react";
import type { ColumnPin, TableColumn } from "@wirework/widget-contracts";
import { draggedOrder, passesColumn, type ColumnPass } from "../column-state";
import { useColumnSlide } from "./use-column-slide";

/** What a data column's header cell is given: that it can be dragged, the drag's handlers, and its mark. */
export type HeaderDragAttributes = ThHTMLAttributes<HTMLElement> & {
  /** The column being dragged. */
  "data-dragging"?: "true" | undefined;
};

/** The attributes of a column's header cell, by its property — or nothing at all when headers are not dragged. */
export type HeaderDrag = ((property: string) => HeaderDragAttributes) | undefined;

export interface HeaderDragView {
  /** The columns the table shows, in the order they stand NOW: the drag's own while a header is held, else the column state's. */
  columns: TableColumn[];
  attributes: HeaderDrag;
}

/**
 * A header's own controls: a press that begins in one is not the start of a drag. The filter row's control whole
 * (`ww-table__filter`: its field, its icon, the room around them), and whatever is a control by its element or
 * its role — the filter icon of a header is a `button`.
 */
const CONTROLS =
  ".ww-table__filter, input, textarea, select, button, a, [role='button'], [role='combobox'], [contenteditable='true']";

/**
 * What the drag carries: a type of its own, and nothing as plain text — let go over a text field (the bar's filter
 * above, another table's filter row) a header types nothing into it.
 */
const COLUMN_TYPE = "application/x-wirework-column";

/** The table the header is in, and the headers of its data columns: each says its column's property. */
const TABLE = ".ww-table";
const HEADERS = "th[data-head-property]";

/**
 * A header held: its column, the properties of the shown columns in the order they stand meanwhile, and the column
 * it passed last (which is not passed back until the pointer comes back).
 */
interface Drag {
  dragged: string;
  order: readonly string[];
  last?: ColumnPass | undefined;
}

/** The order as one text: what two orders are compared by, and what the slide is told the columns come to. */
const text = (order: readonly string[]): string => order.join("\n");

/** Whether the order names exactly the columns there are — each once, whatever their places. */
const names = (order: readonly string[], properties: readonly string[]): boolean =>
  order.length === properties.length && properties.every((property) => order.includes(property));

/**
 * The header of another column the pointer is LEVEL WITH, as the headers are drawn — whatever is under the pointer
 * itself, as long as that is the table. A pinned column's header lies over the ones that scrolled under it: it is
 * the one meant.
 */
function headerAcross(
  table: Element,
  x: number,
  y: number,
  dragged: string,
): { property: string; left: number; width: number } | undefined {
  const box = table.getBoundingClientRect();
  if (x < box.left || x >= box.right || y < box.top || y >= box.bottom) return undefined;
  let found: { property: string; left: number; width: number } | undefined;
  for (const header of table.querySelectorAll<HTMLElement>(HEADERS)) {
    const property = header.dataset["headProperty"];
    if (property === undefined || property === dragged) continue;
    const { left, width } = header.getBoundingClientRect();
    if (x < left || x >= left + width) continue;
    if (header.dataset["pinned"] !== undefined) return { property, left, width };
    found ??= { property, left, width };
  }
  return found;
}

/**
 * THE PAGE'S PART IN A DRAG, from its start until it ends — heard on the page, not on the header.
 *
 *  - The page says yes to the drop at EVERY step of the pointer: as it comes over a new element (`dragenter`) and
 *    for as long as it stays (`dragover`). Both — a pointer that has just come over something new and is let go
 *    before the browser asks again would otherwise be let go over a place that takes nothing, and the drag would
 *    end as one given up. (The columns slide under the pointer: it is over something new often.) Each step is
 *    told to `over`.
 *  - It ends LET GO (`drop`: `end(true)`) or GIVEN UP (its end with no drop — Escape, let go outside the window:
 *    `end(false)`), once.
 *
 * First on the page to hear (`capture`): what is under the pointer may keep the event to itself.
 */
function untilTheDragEnds(over: (x: number, y: number) => void, end: (kept: boolean) => void): AbortController {
  const page = new AbortController();
  const heard = { signal: page.signal, capture: true };
  const takes = (event: globalThis.DragEvent) => {
    event.preventDefault();
    if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move";
    over(event.clientX, event.clientY);
  };
  const ends = (kept: boolean) => {
    page.abort();
    end(kept);
  };
  document.addEventListener("dragenter", takes, heard);
  document.addEventListener("dragover", takes, heard);
  document.addEventListener(
    "drop",
    (event) => {
      event.preventDefault();
      ends(true);
    },
    heard,
  );
  globalThis.addEventListener("dragend", () => ends(false), heard);
  return page;
}

export function useHeaderDrag(
  /** The columns the table shows, in order (the column state's). */
  columns: TableColumn[],
  /** The edge each pinned column stands at. */
  pinned: Readonly<Record<string, ColumnPin>>,
  /** The column state's `reorder`: the shown properties in their new order. */
  reorder: (shown: readonly string[]) => void,
  /** Whether the table has the column menu. */
  offered: boolean,
): HeaderDragView {
  const [drag, setDrag] = useState<Drag>();
  // The drag as the page's listeners find it: they are set once, at its start, and events come faster than renders.
  const held = useRef<Drag | undefined>(undefined);
  // What ends the page's listening, should the table go while a header is held.
  const listening = useRef<AbortController | undefined>(undefined);
  useEffect(() => () => listening.current?.abort(), []);
  // Whether the press that may become a drag began in one of the header's controls.
  const fromControl = useRef(false);

  const shown = useMemo(() => columns.map((column) => column.property), [columns]);
  // The order is kept by property: headers are dragged only while every shown column has one of its own.
  const draggable = offered && new Set(shown).size === shown.length;

  // The columns as they stand: in the drag's order while it lasts — and only while that order still names the
  // columns there are (columns that changed under a drag end its say).
  const standing = useMemo(() => {
    if (drag === undefined || !names(drag.order, shown)) return columns;
    const byProperty = new Map(columns.map((column) => [column.property, column]));
    return drag.order.flatMap((property) => byProperty.get(property) ?? []);
  }, [columns, shown, drag]);
  const order = useMemo(() => standing.map((column) => column.property), [standing]);
  const remember = useColumnSlide(text(order));

  // What the page's listeners read when an event comes: as the last render left it.
  const now = useRef({ shown, pinned, reorder });
  useEffect(() => {
    now.current = { shown, pinned, reorder };
  }, [shown, pinned, reorder]);

  /** The drag's next state, in the ref the page's listeners read and in the render. */
  const hold = useCallback((next: Drag | undefined) => {
    held.current = next;
    setDrag(next);
  }, []);

  /** The pointer somewhere on the page while a header of `table` is held: the dragged column passes another, or not yet. */
  const pointerAt = useCallback(
    (table: Element, x: number, y: number) => {
      const drag = held.current;
      if (drag === undefined || !names(drag.order, now.current.shown)) return;
      const header = headerAcross(table, x, y, drag.dragged);
      if (header === undefined || now.current.pinned[drag.dragged] !== now.current.pinned[header.property]) return;
      // The side that column is on, and whether the pointer is far enough into its header — as it is DRAWN, a
      // sliding one where the eye sees it — for the dragged column to pass it.
      const towards = drag.order.indexOf(header.property) > drag.order.indexOf(drag.dragged) ? "right" : "left";
      if (!passesColumn(towards, header, x, header.property, drag.last)) return;
      // It takes the other side of that column — now. (Another column is always passed to another order: the
      // order asked for is never the one there is.)
      const next = draggedOrder(drag.order, drag.dragged, header.property, towards === "right" ? "after" : "before");
      if (next === undefined) return;
      remember(table, text(next));
      hold({ dragged: drag.dragged, order: next, last: { property: header.property, towards, x } });
    },
    [hold, remember],
  );

  const dragged = drag?.dragged;
  const attributes = useMemo<HeaderDrag>(() => {
    if (!draggable) return undefined;
    return (property) => ({
      draggable: true,
      "data-dragging": dragged === property ? "true" : undefined,
      onPointerDown: (event: PointerEvent<HTMLElement>) => {
        fromControl.current = event.target instanceof Element && event.target.closest(CONTROLS) !== null;
      },
      onDragStart: (event: DragEvent<HTMLElement>) => {
        // The HEADER's own drag only. React brings up, as if from inside, a drag that began in what the header
        // opened elsewhere on the page (text selected in its filter's box and dragged): that one is not a column's.
        if (event.target !== event.currentTarget) return;
        const table = event.currentTarget.closest(TABLE);
        if (fromControl.current || table === null) {
          event.preventDefault();
          return;
        }
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData(COLUMN_TYPE, property);
        const stood = order;
        hold({ dragged: property, order: stood });
        listening.current?.abort();
        listening.current = untilTheDragEnds(
          (x, y) => pointerAt(table, x, y),
          (kept) => {
            const drag = held.current;
            if (drag === undefined) return;
            // A drag the columns changed under has no say; one that moved nothing has nothing to say.
            const moved = names(drag.order, now.current.shown) && text(drag.order) !== text(stood);
            // Kept: the order becomes the column state's, and the columns stand as they stood under the drag.
            if (kept && moved) now.current.reorder(drag.order);
            // Given up: back where they stood — sliding, as they came.
            if (!kept && moved) remember(table, text(stood));
            hold(undefined);
          },
        );
      },
    });
  }, [draggable, dragged, order, hold, remember, pointerAt]);

  return { columns: standing, attributes };
}
