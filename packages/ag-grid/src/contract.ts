/**
 * `grid-table` contract — the `infinite-table` and one thing more: a FILTERS
 * MENU beside the column menu.
 *
 * Everything `infinite-table` says holds (the rows and their key, the
 * columns and the cells, the header filters with their ports and events, the
 * column menu and its state, the bar's title, filters and tools, the cell
 * selection and its menu, the row actions, `more`, the windowed slice and
 * `window`, `position`, the height modes). On top:
 *
 * - The FILTERS MENU (the `filtersMenu` setting): a button "Filters" above
 *   the table, before "Columns", opening a list of filters that are NOT a
 *   column's — a list of `{ name, params? }`, each NAME a filter the
 *   implementation knows, as a toolbar item's name is a tool. Three are
 *   standard, one per kind of choice the headers know: `values` (`params: {
 *   id, label?, options }`), `text` (`{ id, label? }`) and `dates` (`{ id,
 *   label?, time? }`). A HOST registers filters of its own by name — any
 *   component, handed everything filtered by and the way to change one
 *   property's choice — and one registered under a standard name replaces
 *   it. They are filters of the LIST: one choice with the headers and the
 *   bar, read from the same `filterIn` / `filterLike` / `filterBetween`
 *   ports and emitting the same `filter-changed`. The button says how many
 *   of the menu's filters are filtering (`data-count`): a filter is counted
 *   by the properties it names — `params.id`, or `params.properties` for a
 *   filter of several.
 *
 * Implementations expose the facts `infinite-table` exposes on the WIDGET
 * (`data-held`, `data-offset`, `data-total`, `data-open`, `data-selected`,
 * the line under the rows as `data-testid="infinite-table-status"`) and on a
 * body CELL (`data-property`, `data-cell`, `data-at-row`, `data-at-column`).
 * A row and the box the rows scroll in are the grid library's own elements:
 * a row is found by its key the way that library says it, and the keyboard's
 * focus is in a cell, not on the box. The menu's button is named "Filters"
 * (`data-testid="table-filters-button"`, how many filters are filtering as
 * `data-count`), the list it opens is `data-testid="table-filters-menu"`,
 * each filter in it `data-testid="table-menu-filter"` with its name as
 * `data-name`, its label as `data-label` and whether it is filtering as
 * `data-active` — a standard filter's control `data-testid="table-menu-control"`
 * —, and a button "Reset" over them (`data-testid="table-filters-reset"`)
 * that clears what the menu's filters chose.
 */
import { z } from "zod";
import { defineContract, defineExtensionPoint, KEBAB_NAME, type ExtensionPoint } from "@wirework/schema";
import {
  infiniteTableContract,
  infiniteTableSettings,
  TABLE_CELLS,
  TABLE_ROW_ACTIONS,
  TABLE_TOOLBAR_ITEMS,
} from "@wirework/widget-contracts";

/**
 * One filter of the FILTERS MENU: the name an implementation — or the host —
 * registered it under, and `params` passed to it as they are.
 */
export const menuFilterSchema = z
  .object({
    name: z.string().regex(KEBAB_NAME, "A menu filter's name is kebab-case"),
    params: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type MenuFilter = z.infer<typeof menuFilterSchema>;

/** The menu filters every implementation has: one per kind of choice. */
export const MENU_FILTERS = ["values", "text", "dates"] as const;

/** The grid table's kind — what a piece made for this table alone names (`widgets: [GRID_TABLE_KIND]`). */
export const GRID_TABLE_KIND = "grid-table";

/**
 * The filters menu as an EXTENSION POINT (doc/ADR/0029-client-pages-in-pieces.md): an application files its filters
 * in `table/menu-filters/` and lists them under `extends.table`. The contract below takes the infinite table's
 * settings, and with them the table's other points — cells, toolbar items, row actions.
 */
export const TABLE_MENU_FILTERS = defineExtensionPoint({
  id: "table/menu-filters",
  description: "A filter in the grid table's Filters menu",
  acceptedBy: [GRID_TABLE_KIND],
  standard: MENU_FILTERS,
});

/**
 * THE TABLE'S POINTS AS AN APPLICATION THAT HAS THE GRID DESCRIBES THEM (its catalog, the instructions for an AI
 * agent): the standard three — the same points, by their ids — saying that the grid takes their names too, and the
 * grid's own. The contracts package cannot say it: it does not know this kind.
 */
export const GRID_TABLE_POINTS: readonly ExtensionPoint[] = [
  ...[TABLE_TOOLBAR_ITEMS, TABLE_ROW_ACTIONS, TABLE_CELLS].map((point) => ({
    ...point,
    acceptedBy: [...point.acceptedBy, GRID_TABLE_KIND],
  })),
  TABLE_MENU_FILTERS,
];

export const gridTableContract = defineContract({
  kind: GRID_TABLE_KIND,
  description:
    "A data grid: an infinite list with filters and sorting in its headers, a column menu, and a filters menu a host adds its own filters to",
  io: infiniteTableContract.io,
  events: infiniteTableContract.events,
  settings: z.object({
    ...infiniteTableSettings,
    filtersMenu: z
      .array(menuFilterSchema)
      .default([])
      .describe(
        'Filters behind the "Filters" button above the table, in order: [{ "name": "values", "params": { "id": "runner", "label": "Runner", "options": [{ "value": "qa-1" }] } }, { "name": "text", "params": { "id": "reference" } }, { "name": "dates", "params": { "id": "started" } }] — the standard three — or names the host registered. They filter by the same filterIn / filterLike / filterBetween the headers do',
      ),
  }),
  ...(infiniteTableContract.preview === undefined ? {} : { preview: infiniteTableContract.preview }),
});
