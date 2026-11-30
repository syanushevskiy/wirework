/**
 * @wirework/ag-grid — a table widget on AG Grid, COMMUNITY edition (MIT).
 *
 * It does what the antd tables do — the same hooks decide (the table kit of
 * `@wirework/antd-widgets`), AG Grid renders the rows — and adds a FILTERS
 * MENU a host registers its own filters in (contract.ts). What the community
 * edition has no part for is the widget's own: the cell selection and its
 * menu (Copy, Copy with headers, Export as CSV), the column menu, the
 * filters in the headers.
 *
 * LAZY (doc/ADR/0018-lazy-widgets.md): this entry holds the contract and the
 * definition, never the grid — its code is asked for by the pages that show
 * the table. Nothing imported here may reach `ag-grid-community`.
 */
import { implementContract, type ComponentLoader } from "@wirework/react";
import type { ContractProps } from "@wirework/schema";
import { gridTableContract } from "./contract";
import type { AgGridTableOptions } from "./options";

export { gridTableContract, menuFilterSchema, MENU_FILTERS } from "./contract";
export type { MenuFilter } from "./contract";
export type { AgGridTableOptions, MenuFilterComponent, MenuFilterProps, MenuFilters } from "./options";
// The standard filters of the filters menu, for a host that registers its own under a standard name and builds it
// on the standard one (as the tables' `RefreshItem` is exported). They hold none of the grid's code.
export { DatesMenuFilter, TextMenuFilter, ValuesMenuFilter } from "./grid/menu-filters";

/** The registry name of the implementation. */
export const AG_GRID_TABLE_TYPE = "ag-grid-table";

/**
 * The loader of the table's component, made with the host's registries — for
 * a host that wraps the loading in something of its own (its request
 * tracking, a retry): `implementContract(gridTableContract, { type, load })`.
 */
export function loadAgGridTable(
  options: AgGridTableOptions = {},
): ComponentLoader<ContractProps<typeof gridTableContract>> {
  return () => import("./grid/ag-grid-table").then((module) => ({ default: module.createAgGridTable(options) }));
}

/** The table's definition, its component behind `load`: `createAgGridTableWidget({ cells, toolbar, rowActions, filters })`. */
export function createAgGridTableWidget(options: AgGridTableOptions = {}) {
  return implementContract(gridTableContract, {
    type: AG_GRID_TABLE_TYPE,
    load: loadAgGridTable(options),
    // About the least a list takes: the page does not jump when the grid arrives.
    placeholder: { minHeight: "12rem" },
  });
}

/** The table as it comes, for a host without registries of its own. */
export const agGridTable = createAgGridTableWidget();
