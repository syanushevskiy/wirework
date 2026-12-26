/**
 * The table on the live page, by what the `table` contract exposes: row keys
 * and cell properties. Whichever library renders it: an antd table's rows
 * and cells say so themselves, the grid table's are AG Grid's own elements
 * (ag-grid.ts) — a step that goes through these helpers works on both.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { GRID_BOX, GRID_ROW, GRID_ROW_BODY, GRID_TABLE, GRID_VIEWPORT, gridCell, gridRow } from "./ag-grid";
import { live } from "./page";

/** The infinite table on the live page — the antd one, or the grid table. */
export const infiniteTable = (page: Page) => live(page).locator(`[data-testid="antd-infinite-table"], ${GRID_TABLE}`);

/** The element its rows scroll in. */
export const scrollBox = (page: Page) =>
  infiniteTable(page).locator(`[data-testid="infinite-table-scroll"], ${GRID_VIEWPORT}`);

/** The box whose height the list's `heightMode` decides: the rows and the line under them. */
export const listBox = (page: Page) =>
  infiniteTable(page).locator(`[data-testid="infinite-table-scroll"], ${GRID_BOX}`);

/** A rendered row, in a selector — for code that runs in the page. */
export const ROW = `[data-testid="table-row"], ${GRID_ROW}`;

/** The rows the live page's table renders, in the order they stand. */
export const tableRows = (page: Page) => live(page).locator(ROW);

/** A table row on the live page, found by its row key (the rowKey property's value). */
export const tableRow = (page: Page, key: string) =>
  live(page).locator(`[data-testid="table-row"][data-row-key="${key}"], ${gridRow(key)}`);

/** A cell of a row on the live page, by its column's property. */
export const tableCell = (page: Page, key: string, property: string) =>
  tableRow(page, key).locator(`td[data-property="${property}"], ${gridCell(property)}`);

/** A place of a row for the pointer to rest on: a cell of its data, away from the actions at its start. */
export const rowBody = (page: Page, key: string) => tableRow(page, key).locator(`td:last-child, ${GRID_ROW_BODY}`);

/** The key of a rendered row — whichever attribute its library says it in. */
export const expectRowKey = async (row: Locator, key: string): Promise<void> => {
  await expect
    .poll(() => row.evaluate((element) => element.getAttribute("data-row-key") ?? element.getAttribute("row-id")))
    .toBe(key);
};
