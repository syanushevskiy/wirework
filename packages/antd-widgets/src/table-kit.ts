/**
 * The TABLE KIT — what of the two antd tables is not antd's Table: the logic
 * and the chrome a table of ANOTHER grid library is made of, so that it does
 * what these do and looks as they look (the first is `@wirework/ag-grid`).
 *
 * - LOGIC, as hooks and pure functions: the columns and the rows, the column
 *   menu's state, the filter choice, the cell selection with its menu, the
 *   toolbar's items, the bar's filters, the row actions, when a table shows
 *   that it is loading, the row window's arithmetic, the height of a list
 *   that fills the window.
 * - CHROME, as components: the bar above a table (title, filters, tools, the
 *   column menu), the three boxes a header's filter opens, the control of a
 *   filter, a cell as its column's `cell` says, the cell menu and the cell
 *   tip, the cell of the row actions, and the tables' text size.
 *
 * Whoever builds on it renders the grid itself — and says where a cell is in
 * the DOM the way these tables do: `data-at-row` / `data-at-column` on a
 * body cell (the selection reads the cell under the pointer), `data-tip`
 * beside the cell's `data-property` and `data-head-tip` on a header's title
 * where a cut text has a tip.
 */
export { useCellSelection } from "./hooks/use-cell-selection";
export type { CellAttributes, CellEvents, CellSelectionView } from "./hooks/use-cell-selection";
export { useCellTip } from "./hooks/use-cell-tip";
export type { CellTipView } from "./hooks/use-cell-tip";
export type { ColumnEvents, ColumnMenuView, ColumnStateView } from "./hooks/use-column-state";
export { useFillHeight } from "./hooks/use-fill-height";
export { statusOf } from "./hooks/use-infinite-table";
export type { BoxStyle } from "./hooks/use-infinite-table";
export { emptyTextOf, waitingStatus } from "./hooks/use-loading-indicator";
export type { LoadingIndicator, LoadingIndicatorView } from "./hooks/use-loading-indicator";
export { useRowActionEntries } from "./hooks/use-row-actions";
export type {
  RowActionEntriesView,
  RowActionEntry,
  RowActionEvents,
  TableRowAction,
  TableRowActionProps,
  TableRowActions,
} from "./hooks/use-row-actions";
export { useRowSelection } from "./hooks/use-row-selection";
export type { RowSelectionView, SelectionEvents } from "./hooks/use-row-selection";
export { useMenuColumns, useTableLoadingIndicator } from "./hooks/use-table";
export type { TablePaths, TablePorts, TableSettings } from "./hooks/use-table";
export type { TableCellProps, TableCellRenderer, TableCellRenderers } from "./hooks/use-table-cell";
export { filterChoice, isFiltered } from "./hooks/use-table-headers";
export type { ColumnChoice, FilterChoice, HeaderEvents } from "./hooks/use-table-headers";
export {
  NO_CELLS,
  NO_ROWS,
  clickedOn,
  rowClicked,
  rowEntered,
  useRenderedRows,
  useRowRules,
  useTableColumns,
} from "./hooks/use-table-rows";
export type { RowRules } from "./row-click";
export type { ClickKeys, Clicked, RenderedRow, RowEvents } from "./hooks/use-table-rows";
export { useTableToolbar } from "./hooks/use-table-toolbar";
export type {
  TableToolbarItem,
  TableToolbarItemProps,
  TableToolbarItems,
  ToolbarEntry,
  ToolbarEvents,
} from "./hooks/use-table-toolbar";
export { useToolbarFilters } from "./hooks/use-toolbar-filters";
export type { ToolbarFilterEntry } from "./hooks/use-toolbar-filters";
export { tablePieces } from "./pieces";
export type { ReplacingPiece } from "./pieces";
export { headingOf, rowPosition, rowWindow, sliceRequest } from "./row-window";
export type { Heading, RowWindow, SliceRequest } from "./row-window";
export { CellMenu } from "./widgets/cell-menu";
export { CellTip } from "./widgets/cell-tip";
export { FilterControl } from "./widgets/header-filter";
export type { HeaderFilterProps } from "./widgets/header-filter";
export { HeaderPeriod } from "./widgets/header-period";
export { HeaderSearch } from "./widgets/header-search";
export { HeaderValues } from "./widgets/header-values";
export { RowActionsCell, RowActionsTitle, rowActionsOf } from "./widgets/row-actions";
export { TableCell } from "./widgets/table-cells";
export { TableTheme } from "./widgets/table-theme";
export { TableToolbar, toolbarItems } from "./widgets/table-toolbar";
export type { TableToolbarProps } from "./widgets/table-toolbar";
