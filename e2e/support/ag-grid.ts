/**
 * The ONE place the suite knows AG Grid's DOM (as antd.ts is for antd's).
 * The grid table (@wirework/ag-grid) says what the tables say wherever the
 * element is its own — a cell's property, where it is, what is selected —,
 * but a ROW, a header cell and the box the rows scroll in are elements the
 * grid makes: they are found by the grid's own names, here and nowhere else.
 * (AG Grid 36: one element per row, holding its pinned and its scrolling
 * cells; one viewport that scrolls both ways, the header sticking to its top.)
 */

/** The grid table's root, as the widget names it. */
export const GRID_TABLE = '[data-testid="ag-grid-table"]';

/**
 * A body row: the grid keys it by the row's key (`row-id`). A header row is a row too — it has no id —, and a
 * BLANK row (a place of a windowed list the store does not hold, `ww-blank-<n>`) is no row of the list yet.
 */
export const GRID_ROW = '.ag-row[row-id]:not([row-id^="ww-blank-"])';
export const gridRow = (key: string): string => `.ag-row[row-id="${key}"]`;

/** A body cell as the WIDGET renders it, inside the grid's own cell: it carries the property and the selection. */
export const gridCell = (property: string): string => `.ww-ag-grid__cell[data-property="${property}"]`;

/** The grid's OWN cell around the widget's — the element that holds the keyboard's focus. */
export const gridFocusCell = (property: string): string => `.ag-cell:has(> ${gridCell(property)})`;

/** A cell of a row that is in view at the default window: the second of the cells that scroll, away from the row actions. */
export const GRID_ROW_BODY = ".ag-grid-scrolling-cells > .ag-cell:nth-child(2)";

/** The element the rows scroll in, up and down and sideways. */
export const GRID_VIEWPORT = ".ag-grid-viewport";

/** The box the widget gives the grid and the line under its rows — what `heightMode` sizes. */
export const GRID_BOX = '[data-testid="ag-grid-box"]';

/** The strip the grid keeps for its sideways scrollbar, under the rows — as tall as the browser's scrollbars are thick. */
export const GRID_SIDEWAYS_SCROLLBAR = ".ag-body-horizontal-scroll";

/** The grid's header: every column's header cell, across the grid's top. */
export const GRID_HEADER = ".ag-header";

/** The trigger of a header's filter, and the box it opens (outside the page). */
export const GRID_FILTER_TRIGGER = ".ww-grid-filter-trigger";
export const GRID_FILTER_DROPDOWN = ".ww-grid-filter-dropdown";
