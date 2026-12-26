/**
 * ALL antd-table logic lives here (guidelines: render-only components) —
 * the antd Table configuration out of what the tables share
 * (use-table-rows.ts, use-table-headers.ts): the columns, one row per
 * record keyed by its `rowKey` property, each cell as its column's `cell`
 * says, the row props that turn a click into an intent, and — with the
 * `headerFilters` setting on — each column's filter and sorting in its
 * header.
 */
import { useMemo } from "react";
import type { TableColumnsType, TableProps } from "antd";
import type { Emit, PortDefinition, ReadableStore } from "@wirework/schema";
import { useAfterMount, usePort, useStorePath } from "@wirework/react";
import type {
  ColumnOrder,
  ColumnState,
  FilterValues,
  PeriodValues,
  SearchValues,
  TableColumn,
  TableFilter,
  RowAction,
  CellSelectionKey,
  RowSelectionMode,
  TableRow,
  ToolbarItem,
} from "@wirework/widget-contracts";
import { useRowSelection, type RowSelectionView } from "./use-row-selection";
import { columnStateKey } from "../column-state";
import type { TableEvents } from "../widgets/antd-table";
import { useCellSelection, type CellSelectionView } from "./use-cell-selection";
import { useLoadingIndicator, type LoadingIndicator, type LoadingIndicatorView } from "./use-loading-indicator";
import { useTableToolbar, type TableToolbarItems, type ToolbarEntry } from "./use-table-toolbar";
import { useColumnState, type ColumnEvents, type ColumnMenuView, type ColumnStateView } from "./use-column-state";
import { useHeaderDrag, type HeaderDragView } from "./use-header-drag";
import type { TableCellRenderers } from "./use-table-cell";
import { useRowActions, type RowActionsView, type TableRowActions } from "./use-row-actions";
import { useTableHeaders, type TableHeadersView } from "./use-table-headers";
import { useToolbarFilters, type ToolbarFilterEntry } from "./use-toolbar-filters";
import {
  NO_ROWS,
  useRenderedRows,
  useRowProps,
  useRowRules,
  useTableColumns,
  type RenderedRow,
} from "./use-table-rows";

export type { RenderedRow } from "./use-table-rows";
export { NO_CELLS } from "./use-table-rows";

/**
 * What the antd Table is given. Named, not inferred: a declaration file
 * must refer to antd's public `TableProps`, never to the internal package
 * antd builds it from.
 */
export interface TableView {
  columns: TableColumnsType<RenderedRow>;
  rows: RenderedRow[];
  loading: boolean;
  /** Whether the spinner shows, and whether the first answer is still awaited (`loadingIndicator`). */
  indicator: LoadingIndicatorView;
  rowProps: NonNullable<TableProps<RenderedRow>["onRow"]>;
  /** antd's one callback for header filters and sorting. */
  change: NonNullable<TableProps<RenderedRow>["onChange"]>;
  /** The column menu, when the `columnMenu` setting offers it. */
  columnMenu: ColumnMenuView | undefined;
  /** antd's `scroll`: the least width the table needs (the sum of its columns' widths) — narrower, it scrolls sideways. */
  scroll: { x: number };
  /** The toolbar's items, as the `toolbar` setting lists them. */
  toolbar: ToolbarEntry[];
  /** The table's own filters, in the bar above it (the `filters` setting or port). */
  filters: ToolbarFilterEntry[];
  /** The cell selection: the root's handlers, the menu, what is selected. */
  cells: CellSelectionView;
  /** The row selection, when rows are selected with checkboxes (the `rowSelection` setting). */
  selection: RowSelectionView | undefined;
}

/** The store paths every table kind reads. */
export interface TablePaths {
  rows: string;
  loading?: string | undefined;
  columns?: string | undefined;
  filterIn?: string | undefined;
  filterLike?: string | undefined;
  filterBetween?: string | undefined;
  orderBy?: string | undefined;
  filters?: string | undefined;
  columnState?: string | undefined;
  selectedKeys?: string | undefined;
}

/** The ports every table kind reads them through. */
export interface TablePorts {
  rows: PortDefinition<TableRow[]>;
  loading: PortDefinition<boolean>;
  columns: PortDefinition<TableColumn[]>;
  filterIn: PortDefinition<FilterValues>;
  filterLike: PortDefinition<SearchValues>;
  filterBetween: PortDefinition<PeriodValues>;
  orderBy: PortDefinition<ColumnOrder>;
  filters: PortDefinition<TableFilter[]>;
  columnState: PortDefinition<ColumnState>;
  selectedKeys: PortDefinition<string[]>;
}

/** The settings every table kind has. */
export interface TableSettings {
  columns: TableColumn[];
  rowKey: string;
  headerFilters: boolean;
  filterRow: boolean;
  columnMenu: boolean;
  columnStateKey: string;
  moreActionsText: string;
  toolbar: ToolbarItem[];
  filters: TableFilter[];
  rowActions: RowAction[];
  rowSelection: RowSelectionMode;
  cellSelection: boolean;
  cellSelectionKey: CellSelectionKey;
  rowLink: string;
  exportName: string;
  loadingIndicator: LoadingIndicator;
}

/** The columns as the column menu's state shows and orders them, and the menu — what both table kinds do with it. */
export function useMenuColumns(
  store: ReadableStore,
  emit: Emit<ColumnEvents>,
  paths: TablePaths,
  ports: TablePorts,
  settings: TableSettings,
  columns: TableColumn[],
): ColumnStateView {
  return useColumnState(
    store,
    emit,
    paths.columnState,
    ports.columnState,
    columns,
    settings.columnMenu,
    columnStateKey(settings.columnStateKey, paths.rows),
    settings.moreActionsText,
  );
}

/**
 * A header dragged to move its column (use-header-drag.ts), on the column menu's state — what both table kinds do
 * with their headers: the columns in the order they stand NOW (the drag's own while a header is held), and what a
 * header cell carries. Only while the table has the menu: an order nobody could reset is not kept.
 */
export const useMenuHeaderDrag = ({ columns, pinned, reorder, menu }: ColumnStateView): HeaderDragView =>
  useHeaderDrag(columns, pinned, reorder, menu !== undefined);

/**
 * The table's columns with the row actions' column before them
 * (use-row-actions.ts), and the least width the table then needs — what
 * both table kinds do with their row actions.
 */
export function useColumnsWithActions(
  { columns, scroll }: Pick<TableHeadersView, "columns" | "scroll">,
  actions: RowActionsView,
): Pick<TableHeadersView, "columns" | "scroll"> {
  return useMemo(
    () =>
      actions.column === undefined
        ? { columns, scroll }
        : { columns: [actions.column, ...columns], scroll: { x: scroll.x + actions.width } },
    [columns, scroll, actions],
  );
}

/** When the table shows that it is loading (use-loading-indicator.ts) — what both table kinds ask with their paths. */
export function useTableLoadingIndicator(
  store: ReadableStore,
  paths: TablePaths,
  mode: LoadingIndicator,
  loading: boolean,
): LoadingIndicatorView {
  // Rows that ARE there: an empty list is no answer — a store that starts its rows as `[]` has been told nothing
  // yet, and an answer that is empty is known by the load's end.
  const held = useStorePath<unknown>(store, paths.rows);
  const received = Array.isArray(held) && held.length > 0;
  return useLoadingIndicator(mode, loading, paths.loading !== undefined, received);
}

export function useTable(
  store: ReadableStore,
  emit: Emit<TableEvents>,
  paths: TablePaths,
  ports: TablePorts,
  settings: TableSettings,
  cells: TableCellRenderers,
  toolbarItems: TableToolbarItems,
  rowActions: TableRowActions,
): TableView {
  // The table appeared: `load`, once — the reaction calls whatever fetches its
  // data. After the mount, so the page has bound its reactions (useAfterMount).
  useAfterMount(() => emit("load", {}));

  // Validated by the contract's ports: a malformed value shows no rows, never a crash.
  const rows = usePort(store, paths.rows, ports.rows) ?? NO_ROWS;
  const loading = usePort(store, paths.loading, ports.loading) === true;
  const indicator = useTableLoadingIndicator(store, paths, settings.loadingIndicator, loading);
  const columns = useTableColumns(store, paths.columns, ports.columns, settings.columns, rows);
  const renderedRows = useRenderedRows(rows, settings.rowKey);
  const menu = useMenuColumns(store, emit, paths, ports, settings, columns);
  // The columns as they stand: the menu's — and, while a header is held, where the drag has put them.
  const standing = useMenuHeaderDrag(menu);
  // What a press on a row is for: the row's, its link's, the cells' (row-click.ts).
  const rules = useRowRules(columns, settings.rowLink, settings.cellSelection, settings.cellSelectionKey);
  const selection = useCellSelection(
    emit,
    settings.cellSelection,
    standing.columns,
    rows,
    0,
    settings.exportName,
    paths.rows,
    rules.keyed,
  );
  const headers = useTableHeaders(
    store,
    emit,
    paths,
    ports,
    standing.columns,
    cells,
    settings.headerFilters,
    settings.filterRow,
    settings.rowKey,
    selection.cellAttributes,
    menu.pinned,
    standing.attributes,
  );
  const rowProps = useRowProps(emit, rules);
  const rowSelection = useRowSelection(store, emit, paths, ports, settings, renderedRows);
  const toolbar = useTableToolbar(emit, settings.toolbar, toolbarItems, {
    loading,
    filtered: headers.filtered,
    resetFilters: headers.resetFilters,
    selection: rowSelection,
  });
  const filters = useToolbarFilters(store, paths.filters, ports.filters, settings.filters, headers);

  const actions = useRowActions(emit, settings.rowActions, rowActions, rowSelection);
  const withActions = useColumnsWithActions(headers, actions);

  return {
    selection: rowSelection,
    scroll: withActions.scroll,
    toolbar,
    filters,
    columns: withActions.columns,
    rows: renderedRows,
    loading,
    indicator,
    rowProps,
    change: headers.change,
    columnMenu: menu.menu,
    cells: selection,
  };
}
