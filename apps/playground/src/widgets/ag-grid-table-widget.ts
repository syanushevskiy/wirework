/**
 * The demo's GRID table (@wirework/ag-grid): the package's lazy definition
 * made with this application's registries — its cell renderers, and its own
 * filter for the filters menu — and its loader put through the demo's
 * request tracking (`loadedCode`), so a scenario waits for the grid's code
 * like for a server's answer and can read that it arrived
 * (`wirework.loaded()`).
 */
import { AG_GRID_TABLE_TYPE, gridTableContract, loadAgGridTable } from "@wirework/ag-grid";
import type { TableCellRenderers } from "@wirework/antd-widgets";
import { implementContract } from "@wirework/react";
import { loadedCode } from "../api/requests";
import { FailedOnlyFilter } from "./failed-only-filter";
import { AppRefreshItem, AppTextFilter, MarkAction, TopItem } from "./grid-extras";

export function demoGridTable(cells: TableCellRenderers) {
  const load = loadAgGridTable({
    cells,
    // `text` is a standard filter's name: the application's own under it takes its place on this table.
    filters: { "failed-only": FailedOnlyFilter, text: AppTextFilter },
    // `refresh` is a standard tool's name: the application's own under it takes its place on this table.
    toolbar: { top: TopItem, refresh: AppRefreshItem },
    rowActions: { mark: MarkAction },
  });
  return implementContract(gridTableContract, {
    type: AG_GRID_TABLE_TYPE,
    load: () => loadedCode(AG_GRID_TABLE_TYPE, load),
    placeholder: { minHeight: "12rem" },
  });
}
