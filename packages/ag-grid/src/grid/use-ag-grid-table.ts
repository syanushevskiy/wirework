/**
 * ALL grid-table logic lives here (guidelines: render-only components): the
 * table kit's hooks — the columns and the rows, the column menu's state, the
 * filter choice, the cell selection, the toolbar, the bar's filters, the row
 * actions — put together as the antd infinite table puts them, plus what is
 * this table's own: the filters menu, and AG Grid's configuration — its
 * column definitions, the rows it is given (a record per row of the list,
 * blank where a windowed list holds none), how tall its box is.
 *
 * What AG Grid is NOT asked to do: sort, filter or page — the server does,
 * told by the events; this table only says what was asked.
 */
import { useCallback, useMemo, useRef, useState, type RefObject } from "react";
import type {
  CellClickedEvent,
  CellKeyDownEvent,
  ColDef,
  ColumnMovedEvent,
  FullWidthCellKeyDownEvent,
  GetRowIdParams,
} from "ag-grid-community";
import type { Emit, PortDefinition, ReadableStore } from "@wirework/schema";
import { useAfterMount, usePort } from "@wirework/react";
import { columnWidth, tableWidth, type HeightMode } from "@wirework/widget-contracts";
import {
  NO_ROWS,
  clickedOn,
  emptyTextOf,
  statusOf,
  useCellSelection,
  useFillHeight,
  useMenuColumns,
  useRenderedRows,
  useRowActionEntries,
  useTableColumns,
  useRowSelection,
  useTableLoadingIndicator,
  waitingStatus,
  useTableToolbar,
  useToolbarFilters,
  type BoxStyle,
  type CellSelectionView,
  type ColumnMenuView,
  type LoadingIndicatorView,
  type RowSelectionView,
  type TableCellRenderers,
  type TablePaths,
  type TablePorts,
  type TableRowActions,
  type TableSettings,
  type TableToolbarItems,
  type ToolbarEntry,
  type ToolbarFilterEntry,
} from "@wirework/antd-widgets/table-kit";
import type { MenuFilter } from "../contract";
import type { MenuFilters } from "../options";
import type { GridTableEvents } from "./ag-grid-table";
import type { BodyContextValue, HeadContextValue } from "./context";
import { GridActionsCell, GridCell, type GridCellParams } from "./grid-cell";
import { GridActionsHeader, GridHeader, type GridHeaderParams } from "./grid-header";
import { FILTER_ROW_HEIGHT, HEADER_HEIGHT, ROW_HEIGHT, gridRows, naturalHeight, type GridRow } from "./rows";
import { useFilterChoice } from "./use-filter-choice";
import { useFiltersMenu, type FiltersMenuView } from "./use-filters-menu";
import { useGridScroll, type GridScrollView } from "./use-grid-scroll";

/** The line under the rows, px: what a list as tall as its rows adds to them. */
export const STATUS_HEIGHT = 32;

/** The column of the row actions: no data column — no property, so not in the column menu, the selection or the export. */
const ACTIONS_COLUMN = "ww-row-actions";

/** What the grid, its box and the bar above it are given. */
export interface AgGridTableView {
  /** AG Grid's column definitions, its rows and how it names a row. */
  columnDefs: ColDef<GridRow>[];
  rows: GridRow[];
  rowId: (params: GetRowIdParams<GridRow>) => string;
  /** The grid's own events the list hears where it stands by (use-grid-scroll.ts). */
  scroll: GridScrollView;
  onCellClicked: (event: CellClickedEvent<GridRow>) => void;
  onCellKeyDown: (event: CellKeyDownEvent<GridRow> | FullWidthCellKeyDownEvent<GridRow>) => void;
  /** A header was dragged to another place; and whether headers are dragged at all. */
  onColumnMoved: (event: ColumnMovedEvent<GridRow>) => void;
  movable: boolean;
  /** The header's height, px: the filter row makes it taller. */
  headerHeight: number;
  /** What the grid's "no rows" overlay is given. */
  empty: { text: string };
  /** What the grid's cells and headers read (context.ts). */
  body: BodyContextValue;
  head: HeadContextValue;
  loading: boolean;
  indicator: LoadingIndicatorView;
  columnMenu: ColumnMenuView | undefined;
  filtersMenu: FiltersMenuView | undefined;
  toolbar: ToolbarEntry[];
  filters: ToolbarFilterEntry[];
  cells: CellSelectionView;
  /** The row selection, when rows are selected with checkboxes (the `rowSelection` setting). */
  selection: RowSelectionView | undefined;
  /** The box the grid and the line under its rows are in, and how tall it is. */
  boxRef: RefObject<HTMLDivElement | null>;
  boxStyle: BoxStyle;
  /** The least width the columns need: narrower, the grid scrolls sideways. */
  minWidth: number;
  held: number;
  offset: number;
  total: number | undefined;
  open: boolean;
  status: string;
}

const valueOf: NonNullable<ColDef<GridRow>["valueGetter"]> = (params) => params.data?.rendered?.row;

export function useAgGridTable(
  store: ReadableStore,
  emit: Emit<GridTableEvents>,
  paths: TablePaths & {
    total?: string | undefined;
    hasMore?: string | undefined;
    offset?: string | undefined;
    position?: string | undefined;
  },
  ports: TablePorts & {
    total: PortDefinition<number>;
    hasMore: PortDefinition<boolean>;
    offset: PortDefinition<number>;
    position: PortDefinition<number>;
  },
  settings: TableSettings & {
    height: number;
    heightMode: HeightMode;
    bottomGap: number;
    windowed: boolean;
    fetchAhead: number;
    filtersMenu: MenuFilter[];
    wrapCells: boolean;
    oneLineHeaders: boolean;
    emptyText: string;
    loadingText: string;
  },
  cells: TableCellRenderers,
  toolbarItems: TableToolbarItems,
  rowActions: TableRowActions,
  menuFilters: MenuFilters,
): AgGridTableView {
  // The table appeared: `load`, once — the reaction calls whatever fetches its data. After the mount, so the page
  // has bound its reactions (useAfterMount) — and from then on the list may ask for rows.
  const [announced, setAnnounced] = useState(false);
  useAfterMount(() => {
    emit("load", {});
    setAnnounced(true);
  });

  // Validated by the contract's ports: a malformed value shows the default, never a crash.
  const rows = usePort(store, paths.rows, ports.rows) ?? NO_ROWS;
  const loading = usePort(store, paths.loading, ports.loading) === true;
  const indicator = useTableLoadingIndicator(store, paths, settings.loadingIndicator, loading);
  const total = usePort(store, paths.total, ports.total);
  const open = usePort(store, paths.hasMore, ports.hasMore) === true;
  const columns = useTableColumns(store, paths.columns, ports.columns, settings.columns, rows);
  const renderedRows = useRenderedRows(rows, settings.rowKey);
  const menu = useMenuColumns(store, emit, paths, ports, settings, columns);
  // WINDOWED: the rows held are a slice of the list, `offset` rows into it; the grid scrolls over the whole list.
  const { windowed } = settings;
  const slice = usePort(store, paths.offset, ports.offset) ?? 0;
  const offset = windowed ? slice : 0;
  const count = windowed ? Math.max(total ?? 0, offset + rows.length) : rows.length;
  // The cells selected count through the whole list: a slice that moves on keeps the selection where it was.
  const selection = useCellSelection(
    emit,
    settings.cellSelection,
    menu.columns,
    rows,
    offset,
    settings.exportName,
    paths.rows,
  );
  const filter = useFilterChoice(store, emit, paths, ports);
  // Rows are selected among the rows HELD: the header's checkbox is for those, a key stays when its row is dropped.
  const rowSelection = useRowSelection(store, emit, paths, ports, settings, renderedRows);
  const toolbar = useTableToolbar(emit, settings.toolbar, toolbarItems, {
    loading,
    filtered: filter.filtered,
    resetFilters: filter.resetFilters,
    selection: rowSelection,
  });
  const filters = useToolbarFilters(store, paths.filters, ports.filters, settings.filters, filter);
  const filtersMenu = useFiltersMenu(settings.filtersMenu, menuFilters, filter);
  const actions = useRowActionEntries(emit, settings.rowActions, rowActions, rowSelection);

  // A click on a cell, decided in one place as the tables decide it: the row's, a link's the page follows, or a
  // control's own.
  const onCellClicked = useCallback(
    ({ event, data }: CellClickedEvent<GridRow>) => {
      const rendered = data?.rendered;
      const row = event?.target instanceof Element ? event.target.closest("[role='row']") : null;
      if (!(event instanceof MouseEvent) || rendered === undefined || row === null) return;
      const target = clickedOn(event.target, row, event);
      if (target.on === "row") {
        emit("row-selected", { key: rendered.key, row: rendered.row });
      } else if (target.on === "link" && target.follow) {
        event.preventDefault();
        emit("link-clicked", { href: target.href, key: rendered.key, property: target.property, row: rendered.row });
      }
    },
    [emit],
  );
  // A row is reached by the keyboard through its cells: Enter or Space on a cell selects the row (a control
  // inside keeps its own keys).
  const onCellKeyDown = useCallback(
    ({ event, data }: CellKeyDownEvent<GridRow> | FullWidthCellKeyDownEvent<GridRow>) => {
      const rendered = data?.rendered;
      if (!(event instanceof KeyboardEvent) || rendered === undefined) return;
      if (event.key !== "Enter" && event.key !== " ") return;
      if (!(event.target instanceof Element) || !event.target.classList.contains("ag-cell")) return;
      event.preventDefault();
      emit("row-selected", { key: rendered.key, row: rendered.row });
    },
    [emit],
  );

  const body = useMemo<BodyContextValue>(
    () => ({ cells, attributes: selection.cellAttributes, actions, loadingText: settings.loadingText }),
    [cells, selection.cellAttributes, actions, settings.loadingText],
  );
  const head = useMemo<HeadContextValue>(
    () => ({
      offered: settings.headerFilters,
      choice: filter.choice,
      order: filter.order,
      choose: filter.choose,
      sort: filter.sort,
      keepsPeriods: filter.keepsPeriods,
      filterRow: settings.filterRow,
    }),
    [
      settings.headerFilters,
      settings.filterRow,
      filter.choice,
      filter.order,
      filter.choose,
      filter.sort,
      filter.keepsPeriods,
    ],
  );

  // The definitions say what a column IS — its place, its width, the edge it is pinned to. Nothing that changes
  // as the table is used is in them: the grid would make every cell again.
  const { rowKey, wrapCells, oneLineHeaders } = settings;
  // The column at the start of the rows: their checkbox, their actions — there with either.
  const hasActions = actions.width > 0;
  const columnDefs = useMemo<ColDef<GridRow>[]>(() => {
    const data = menu.columns.map((column, at): ColDef<GridRow> => {
      const width = columnWidth(column, rowKey);
      const pinned = menu.pinned[column.property];
      return {
        colId: column.property,
        headerName: column.title,
        // null, not undefined: a column let go must be told so.
        pinned: pinned ?? null,
        // `wrapCells`: a cell's text wraps, and its row is as tall as the longest cell in it.
        wrapText: wrapCells,
        autoHeight: wrapCells,
        // A header is one line only when asked (`oneLineHeaders`): otherwise a long title wraps and the header grows.
        wrapHeaderText: !oneLineHeaders,
        autoHeaderHeight: !oneLineHeaders,
        // The width the table's least width is the sum of: narrower, the grid scrolls; wider, the columns share the room.
        minWidth: width,
        ...(pinned === undefined ? { flex: width } : { width }),
        // The row itself is the cell's value: a cell is made again when anything of its row changed.
        valueGetter: valueOf,
        cellRenderer: GridCell,
        cellRendererParams: { tableColumn: column, at } satisfies GridCellParams,
        headerComponent: GridHeader,
        headerComponentParams: { tableColumn: column, pinned } satisfies GridHeaderParams,
      };
    });
    if (!hasActions) return data;
    const own: ColDef<GridRow> = {
      colId: ACTIONS_COLUMN,
      headerName: "Row actions",
      // In view however far the grid is scrolled sideways.
      pinned: "left",
      lockPosition: "left",
      width: actions.width,
      minWidth: actions.width,
      maxWidth: actions.width,
      resizable: false,
      suppressMovable: true,
      valueGetter: valueOf,
      cellRenderer: GridActionsCell,
      headerComponent: GridActionsHeader,
      headerClass: "ww-table__actions",
      cellClass: "ww-ag-grid__actions",
    };
    return [own, ...data];
  }, [menu.columns, menu.pinned, rowKey, hasActions, actions.width, wrapCells, oneLineHeaders]);

  // A header DRAGGED to another place: the grid has moved the column; where the shown columns now stand goes into
  // the column state — the column menu shows it, Reset undoes it, a reload keeps it. Only while there is a menu:
  // an order nobody could reset is not kept, so without it the headers are not dragged at all.
  const movable = menu.menu !== undefined;
  const { reorder } = menu;
  const onColumnMoved = useCallback(
    ({ finished, source, api }: ColumnMovedEvent<GridRow>) => {
      if (!finished || source !== "uiColumnMoved") return;
      reorder(
        api
          .getAllDisplayedColumns()
          .map((column) => column.getColId())
          .filter((id) => id !== ACTIONS_COLUMN),
      );
    },
    [reorder],
  );

  // The header: its own height, and under every title a control more with the filter row.
  const headerHeight = HEADER_HEIGHT + (settings.filterRow ? FILTER_ROW_HEIGHT : 0);

  const gridData = useMemo(() => gridRows(renderedRows, offset, count), [renderedRows, offset, count]);
  const rowId = useCallback((params: GetRowIdParams<GridRow>) => params.data.id, []);

  // How tall the box is (doc/ADR/0021-table-height.md): as tall as its rows and at most the height, exactly it,
  // — measured — the room down to the bottom of the window, or — by CSS alone — what its layout cell leaves
  // under the bar; the height is then the least.
  const boxRef = useRef<HTMLDivElement>(null);
  const { height, heightMode } = settings;
  const filled = useFillHeight(boxRef, heightMode === "fill", height, settings.bottomGap);
  // The least width the columns need: narrower, the grid scrolls sideways.
  const minWidth = tableWidth(menu.columns, rowKey) + actions.width;
  const scroll = useGridScroll(
    store,
    emit,
    boxRef,
    announced,
    {
      rows,
      loading,
      total,
      open,
      offset,
      count,
      windowed,
      fetchAhead: settings.fetchAhead,
      height,
      wrap: wrapCells,
      measured: heightMode === "max",
      needs: minWidth,
    },
    paths.position,
    ports.position,
  );
  // As tall as its rows: what the grid measured of its header and its rows — until it has, every row one line
  // under a header of one.
  const { content } = scroll;
  const boxStyle = useMemo<BoxStyle>(() => {
    if (heightMode === "max") {
      return {
        height: naturalHeight(
          content?.rows ?? count * ROW_HEIGHT,
          height,
          // Under the rows: the line that counts them, and a sideways scrollbar where it takes room.
          STATUS_HEIGHT + (content?.bar ?? 0),
          content === undefined || content.header === 0 ? headerHeight : content.header,
        ),
      };
    }
    if (heightMode === "fill-cell") return { minHeight: height };
    return { height: filled ?? height };
  }, [heightMode, height, filled, count, headerHeight, content]);

  // What the grid says where its rows would be when there are none — nothing while the first answer is awaited.
  const emptyText = emptyTextOf(indicator, settings.emptyText);
  const empty = useMemo(() => ({ text: emptyText }), [emptyText]);

  // Waiting for the first answer (`loadingIndicator: "first"`), the line claims no count.
  const status = waitingStatus(indicator, settings.loadingText) ?? statusOf(rows.length, total, windowed, open);

  return {
    columnDefs,
    rows: gridData,
    rowId,
    scroll,
    onCellClicked,
    onCellKeyDown,
    onColumnMoved,
    movable,
    headerHeight,
    empty,
    body,
    head,
    loading,
    indicator,
    columnMenu: menu.menu,
    filtersMenu,
    toolbar,
    filters,
    cells: selection,
    selection: rowSelection,
    boxRef,
    boxStyle,
    minWidth,
    held: rows.length,
    offset,
    total,
    open,
    status,
  };
}
