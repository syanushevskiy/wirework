/**
 * The grid table — the AG Grid (community) implementation of the
 * `grid-table` contract: the infinite list of the antd tables with the rows
 * rendered by AG Grid, the same bar above it (title, filters, tools, the
 * column menu) and one menu more, "Filters". Render-only: logic in
 * useAgGridTable.
 *
 * THE GRID'S CODE IS HERE and nowhere the package's entry reaches: this
 * module is loaded by the pages that show the table (index.ts).
 */
import {
  AllCommunityModule,
  themeQuartz,
  type ColDef,
  type SuppressHeaderKeyboardEventParams,
  type SuppressKeyboardEventParams,
} from "ag-grid-community";
import { AgGridReact, type CustomNoRowsOverlayProps } from "ag-grid-react";
import { Spin, Typography } from "antd";
import type { ContractProps } from "@wirework/schema";
import {
  CellMenu,
  CellTip,
  NO_CELLS,
  TableTheme,
  TableToolbar,
  rowActionsOf,
  toolbarItems,
  useCellTip,
} from "@wirework/antd-widgets/table-kit";
import { gridTableContract } from "../contract";
import type { AgGridTableOptions } from "../options";
import { BodyContext, HeadContext } from "./context";
import { FiltersMenu } from "./filters-menu";
import { GridLoadingRow, isLoadingRow } from "./grid-cell";
import { menuFiltersOf } from "./menu-filters";
import { ROW_HEIGHT, type GridRow } from "./rows";
import { useAgGridTable } from "./use-ag-grid-table";
import { HEADER_FILTER } from "./use-grid-header";

/** Exported so the hooks can type their `emit` without a runtime cycle. */
export type GridTableEvents = (typeof gridTableContract)["events"];

/** Every COMMUNITY module: the widget uses nothing of the enterprise edition. */
const MODULES = [AllCommunityModule];

/**
 * The grid in the tables' own look: their text size, the application's font,
 * antd's colours where it says them (its CSS variables; the grid's own
 * otherwise).
 */
const THEME = themeQuartz.withParams({
  fontFamily: "inherit",
  fontSize: 12,
  headerFontSize: 12,
  headerFontWeight: 600,
  spacing: 6,
  wrapperBorderRadius: 8,
  accentColor: "var(--ant-color-primary, #1677ff)",
  backgroundColor: "var(--ant-color-bg-container, #fff)",
  foregroundColor: "var(--ant-color-text, rgba(0, 0, 0, 0.88))",
  headerBackgroundColor: "var(--ant-color-fill-quaternary, #fafafa)",
  borderColor: "var(--ant-color-split, rgba(5, 5, 5, 0.06))",
});

/** A link, a button, a field inside a cell or a header: what takes the keyboard's focus there. */
const CONTROLS = "a[href], button, input, select, textarea";

/** A key pressed inside a header's own control — a field of the filter row — is that control's, not the grid's header navigation's. */
const ownHeaderKey = ({ event }: SuppressHeaderKeyboardEventParams<GridRow>): boolean => {
  const { target } = event;
  if (!(target instanceof Element)) return false;
  if (target.closest(HEADER_FILTER) !== null) return true;
  // Tab on a header that has a control — its filter's trigger, a field of the filter row — goes INTO the header,
  // to that control: the grid's own Tab steps from header to header and would never reach one.
  return event.key === "Tab" && !event.shiftKey && target.querySelector(`${HEADER_FILTER} :is(${CONTROLS})`) !== null;
};

/**
 * Tab in a cell that holds a control — a link to the run, the Copy button, the star — is the browser's: the focus
 * goes INTO the cell, to its control, and on from control to control. The grid's own Tab steps from cell to
 * cell and would never reach one. A cell without a control keeps the grid's.
 */
const tabIntoControls = ({ event }: SuppressKeyboardEventParams<GridRow>): boolean =>
  event.key === "Tab" &&
  event.target instanceof Element &&
  event.target.closest("[role='gridcell']")?.querySelector(CONTROLS) != null;

/** What every column is unless its definition says otherwise: the server sorts and filters. */
const DEFAULT_COLUMN: ColDef<GridRow> = {
  sortable: false,
  // A width dragged would be nobody's to keep: the widths are the columns' own (`width`), the rest is shared.
  resizable: false,
  suppressKeyboardEvent: tabIntoControls,
  suppressHeaderMenuButton: true,
  // A header dragged moves its column among its own — it is pinned and let go in the column menu.
  lockPinned: true,
  suppressHeaderKeyboardEvent: ownHeaderKey,
  // The cell's value is its row: nothing for the grid to guess a type from.
  cellDataType: false,
};

/** What the grid says where its rows would be, when there are none. */
function NoRows({ text }: CustomNoRowsOverlayProps & { text: string }) {
  return (
    <span className="ww-ag-grid__empty" data-testid="table-empty">
      {text}
    </span>
  );
}

export function createAgGridTable({
  cells = NO_CELLS,
  toolbar: ownItems,
  rowActions: ownActions,
  filters: ownFilters,
}: AgGridTableOptions = {}) {
  const items = toolbarItems(ownItems);
  const actions = rowActionsOf(ownActions);
  const menuFilters = menuFiltersOf(ownFilters);

  return function AgGridTable({ viewModel, store, emit }: ContractProps<typeof gridTableContract>) {
    const view = useAgGridTable(
      store,
      emit,
      {
        rows: viewModel.inputs.rows,
        loading: viewModel.inputs.loading,
        columns: viewModel.inputs.columns,
        total: viewModel.inputs.total,
        hasMore: viewModel.inputs.hasMore,
        offset: viewModel.inputs.offset,
        position: viewModel.inputs.position,
        filterIn: viewModel.inputs.filterIn,
        filterLike: viewModel.inputs.filterLike,
        filterBetween: viewModel.inputs.filterBetween,
        orderBy: viewModel.inputs.orderBy,
        filters: viewModel.inputs.filters,
        columnState: viewModel.inputs.columnState,
        selectedKeys: viewModel.inputs.selectedKeys,
      },
      gridTableContract.io.inputs,
      {
        columns: viewModel.columns,
        rowKey: viewModel.rowKey,
        headerFilters: viewModel.headerFilters,
        filterRow: viewModel.filterRow,
        columnMenu: viewModel.columnMenu,
        columnStateKey: viewModel.columnStateKey,
        moreActionsText: viewModel.moreActionsText,
        toolbar: viewModel.toolbar,
        filters: viewModel.filters,
        rowActions: viewModel.rowActions,
        rowSelection: viewModel.rowSelection,
        cellSelection: viewModel.cellSelection,
        cellSelectionKey: viewModel.cellSelectionKey,
        rowLink: viewModel.rowLink,
        exportName: viewModel.exportName,
        loadingIndicator: viewModel.loadingIndicator,
        height: viewModel.height,
        heightMode: viewModel.heightMode,
        bottomGap: viewModel.bottomGap,
        windowed: viewModel.windowed,
        fetchAhead: viewModel.fetchAhead,
        filtersMenu: viewModel.filtersMenu,
        wrapCells: viewModel.wrapCells,
        oneLineHeaders: viewModel.oneLineHeaders,
        emptyText: viewModel.emptyText,
        loadingText: viewModel.loadingText,
      },
      cells,
      items,
      actions,
      menuFilters,
    );
    // A cell is one line unless `wrapCells`, a header only with `oneLineHeaders`: what is cut where it does not fit
    // is shown whole under the pointer.
    const tip = useCellTip(!viewModel.wrapCells, viewModel.oneLineHeaders);

    return (
      <div
        className="ww-table ww-ag-grid"
        data-testid="ag-grid-table"
        data-path={viewModel.inputs.rows}
        data-loading={view.loading}
        data-waiting={view.indicator.waiting}
        // Whether the grid's spinner lies over the rows now (`loadingIndicator`): a fact for tests.
        data-spinning={view.indicator.spinning}
        data-min-width={view.minWidth}
        data-held={view.held}
        data-offset={view.offset}
        data-windowed={viewModel.windowed}
        data-height-mode={viewModel.heightMode}
        data-total={view.total}
        data-open={view.open}
        data-cell-selection={viewModel.cellSelection}
        data-filter-row={viewModel.filterRow}
        data-wrap-cells={viewModel.wrapCells}
        data-one-line-headers={viewModel.oneLineHeaders}
        data-selected={view.cells.selected}
        data-row-selection={viewModel.rowSelection}
        // Whose a press is: the rows are links (their pointer says so, styles.css), the cells wait for a key.
        data-row-link={viewModel.rowLink === "" ? undefined : viewModel.rowLink}
        data-cell-selection-key={viewModel.cellSelectionKey}
        data-selected-rows={view.selection?.keys.length}
        {...view.cells.root}
        {...tip.root}
      >
        <TableTheme>
          <CellMenu view={view.cells} />
          <CellTip tip={tip.tip} />
          <TableToolbar
            title={viewModel.title}
            filters={view.filters}
            items={view.toolbar}
            columnMenu={view.columnMenu}
            align={viewModel.toolbarAlign}
            extra={view.filtersMenu === undefined ? undefined : <FiltersMenu menu={view.filtersMenu} />}
            selection={view.selection}
          />
          {/* The box the grid and the line under its rows are in: as tall as the settings say. */}
          <div ref={view.boxRef} className="ww-ag-grid__box" data-testid="ag-grid-box" style={view.boxStyle}>
            <div className="ww-ag-grid__grid">
              <BodyContext.Provider value={view.body}>
                <HeadContext.Provider value={view.head}>
                  <AgGridReact<GridRow>
                    modules={MODULES}
                    theme={THEME}
                    rowData={view.rows}
                    columnDefs={view.columnDefs}
                    defaultColDef={DEFAULT_COLUMN}
                    getRowId={view.rowId}
                    rowHeight={ROW_HEIGHT}
                    // A place whose row is on its way is one row across the grid that says so (`loadingText`).
                    isFullWidthRow={isLoadingRow}
                    fullWidthCellRenderer={GridLoadingRow}
                    headerHeight={view.headerHeight}
                    noRowsOverlayComponent={NoRows}
                    noRowsOverlayComponentParams={view.empty}
                    // A header is dragged to move its column — the order is the column menu's state, so only while
                    // there is a menu to see and reset it in. A header dragged off the grid hides nothing.
                    suppressMovableColumns={!view.movable}
                    suppressDragLeaveHidesColumns
                    onColumnMoved={view.onColumnMoved}
                    // A dozen columns: all rendered, so the page says which the table has. Rows and columns stand
                    // in the DOM in the order they are seen in.
                    suppressColumnVirtualisation
                    ensureDomOrder
                    // New rows do not send the list back to its top: where it stands is the `position` port's.
                    suppressScrollOnNewData
                    onGridReady={view.scroll.onGridReady}
                    onFirstDataRendered={view.scroll.onFirstDataRendered}
                    onBodyScroll={view.scroll.onBodyScroll}
                    onGridSizeChanged={view.scroll.onGridSizeChanged}
                    // The rows were laid out again (other rows, rows of other heights): where the list stands
                    // and how tall its rows are may have changed without a scroll.
                    onModelUpdated={view.scroll.onBodyScroll}
                    onViewportChanged={view.scroll.onBodyScroll}
                    onCellClicked={view.onCellClicked}
                    onCellKeyDown={view.onCellKeyDown}
                  />
                </HeadContext.Provider>
              </BodyContext.Provider>
              {/*
                The spinner: on every fetch, or only until the first answer (`loadingIndicator`). The widget's own,
                over the grid — the grid's loading overlay takes the keyboard's focus from whatever held it, and a
                header that sorted by Enter could not be pressed again until its rows had come.
              */}
              {view.indicator.spinning ? (
                <div className="ww-ag-grid__loading" data-testid="table-loading" role="status" aria-label="Loading">
                  <Spin />
                </div>
              ) : null}
            </div>
            {/* The line that says how many rows there are: under the rows, always in view. */}
            <div className="ww-ag-grid__status" data-testid="infinite-table-status">
              <Typography.Text type="secondary">{view.status}</Typography.Text>
            </div>
          </div>
        </TableTheme>
      </div>
    );
  };
}
