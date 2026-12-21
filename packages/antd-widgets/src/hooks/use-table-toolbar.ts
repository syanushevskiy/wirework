/**
 * The TOOLBAR of the two antd tables (`toolbar` in the `table` contract):
 * the items the page lists, each resolved BY NAME against the items the
 * table was made with — the standard two (`reset-filters`, `refresh`) and
 * whatever the host registered, a host's item under a standard name
 * replacing it. Like a custom cell's renderer, an item is a component the
 * host owns; unlike a cell it ACTS, so it is handed what a tool of a table
 * may do: ask for the rows again, filter by nothing, and — `act` — tell the
 * page that it was used, with the rows selected: a BULK action is a tool
 * that acts on the selection (doc/ADR/0031-row-selection-and-bulk-actions.md).
 *
 * A name nothing is registered under shows nothing, and the console says
 * why — once per name: the list is configuration, read at runtime.
 */
import { useCallback, useMemo, type ComponentType } from "react";
import type { Emit } from "@wirework/schema";
import type { tableToolbarEvents, ToolbarItem } from "@wirework/widget-contracts";
import type { RowSelectionView } from "./use-row-selection";

/** The events the toolbar itself emits — the part of every table kind's events a tool decides. */
export type ToolbarEvents = typeof tableToolbarEvents;

/** What an item the host registers receives: the table's state a tool shows, and what it may do. */
export interface TableToolbarItemProps {
  /** The `params` of the item, as the page declared them. */
  params: Record<string, unknown>;
  /** True while the rows are being fetched. */
  loading: boolean;
  /** True while the table is filtered by anything. */
  filtered: boolean;
  /** Ask for the rows again: emits the table's `refresh`. */
  refresh: () => void;
  /** Filter by nothing: emits the table's `filter-changed` with nothing chosen. */
  resetFilters: () => void;
  /**
   * The rows selected with their checkboxes (the `rowSelection` setting): their keys, and the rows of them the table
   * holds — both empty while none is, or rows are not selected at all. What a BULK action acts on.
   */
  selection: ToolbarSelection;
  /** Tell the page: emits the table's `toolbar-action` with this item's name, `detail` and the selection. */
  act: (detail?: Record<string, unknown>) => void;
  /** Select no row: emits the table's `row-selection-changed` with nothing selected. */
  clearSelection: () => void;
}

/** What a tool is told of the row selection: the keys selected, and the rows of them the table holds. */
export type ToolbarSelection = Pick<RowSelectionView, "keys" | "rows">;
export type TableToolbarItem = ComponentType<TableToolbarItemProps>;
/** Toolbar items by name; a page selects them with `toolbar: [{ name }]`. */
export type TableToolbarItems = Readonly<Record<string, TableToolbarItem>>;

/** One item as the toolbar renders it. */
export interface ToolbarEntry {
  key: string;
  name: string;
  Item: TableToolbarItem;
  props: TableToolbarItemProps;
}

/** What of the table the toolbar's items show and use. */
export interface ToolbarState {
  loading: boolean;
  filtered: boolean;
  resetFilters: () => void;
  /** The row selection, when rows are selected with checkboxes (use-row-selection.ts). */
  selection?: RowSelectionView | undefined;
}

const NO_PARAMS: Record<string, unknown> = {};
const NO_SELECTION: ToolbarSelection = { keys: [], rows: [] };
const nothing = (): void => undefined;
const warned = new Set<string>();

/** Once per unknown name (see use-table-cell.ts: a runtime name has no boot-time report to land in). */
function warnUnknown(name: string): void {
  if (warned.has(name)) return;
  warned.add(name);
  // eslint-disable-next-line no-console -- a runtime name has no boot-time report to land in
  console.warn(`table: no toolbar item is registered as "${name}" — it is left out`);
}

export function useTableToolbar(
  emit: Emit<ToolbarEvents>,
  configured: ToolbarItem[],
  items: TableToolbarItems,
  { loading, filtered, resetFilters, selection }: ToolbarState,
): ToolbarEntry[] {
  const refresh = useCallback(() => emit("refresh", {}), [emit]);
  return useMemo(() => {
    const selected: ToolbarSelection =
      selection === undefined ? NO_SELECTION : { keys: selection.keys, rows: selection.rows };
    return configured.flatMap(({ name, params }, index) => {
      const Item = items[name];
      if (Item === undefined) {
        warnUnknown(name);
        return [];
      }
      const props: TableToolbarItemProps = {
        params: params ?? NO_PARAMS,
        loading,
        filtered,
        refresh,
        resetFilters,
        selection: selected,
        act: (detail = {}) => emit("toolbar-action", { name, detail, keys: [...selected.keys], rows: selected.rows }),
        clearSelection: selection?.clear ?? nothing,
      };
      return [{ key: `${index}:${name}`, name, Item, props }];
    });
  }, [configured, items, loading, filtered, refresh, resetFilters, selection, emit]);
}
