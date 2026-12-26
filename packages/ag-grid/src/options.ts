/**
 * What a HOST gives the grid table when it makes one: its own cell
 * renderers, toolbar items and row actions — the antd tables' own registries,
 * so one set serves every table of the application — and its own filters for
 * the FILTERS MENU. Types only: nothing here reaches the grid's code.
 */
import type { ComponentType } from "react";
import type { Pieces } from "@wirework/schema";
import type { TableCellRenderers, TableRowActions, TableToolbarItems } from "@wirework/antd-widgets";
import type { ColumnChoice, FilterChoice } from "@wirework/antd-widgets/table-kit";

/**
 * What a filter the host registers for the filters menu receives. Like a
 * toolbar item it ACTS, so it is handed what a filter may do and nothing
 * else: read everything the table is filtered by, and change ONE property's
 * choice — which emits the table's `filter-changed` with the whole choice.
 */
export interface MenuFilterProps {
  /** The `params` of the filter, as the page declared them. */
  params: Record<string, unknown>;
  /** Everything the table is filtered by now: the headers', the bar's and the menu's choice are one. */
  choice: FilterChoice;
  /** Change one property's choice: its values, its text or its period (empty = not filtered by). */
  choose: (property: string, next: ColumnChoice) => void;
  /**
   * Whether a PERIOD has somewhere to live: the table's `filterBetween` input is bound. A filter by dates offers
   * none while it is not — a choice that goes nowhere would show as nothing chosen.
   */
  keepsPeriods: boolean;
}
export type MenuFilterComponent = ComponentType<MenuFilterProps>;
/** Menu filters by name; a page selects them with `filtersMenu: [{ name }]`. */
export type MenuFilters = Readonly<Record<string, MenuFilterComponent>>;

export interface AgGridTableOptions {
  /**
   * The application's collected PIECES (doc/ADR/0029-client-pages-in-pieces.md): the table takes what was made for
   * the points it reads — cells, toolbar items, row actions, menu filters. The maps below are laid over them.
   */
  pieces?: Pieces;
  /** Cell renderers the table offers by name (`cell: { kind: "custom", name }`). */
  cells?: TableCellRenderers;
  /** Toolbar items by name, over the standard `reset-filters` and `refresh`. */
  toolbar?: TableToolbarItems;
  /** Row actions by name, over the standard `favorite`. */
  rowActions?: TableRowActions;
  /** Filters of the filters menu by name, over the standard `values`, `text` and `dates`. */
  filters?: MenuFilters;
}
