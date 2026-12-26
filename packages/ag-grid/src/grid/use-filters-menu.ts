/**
 * The FILTERS MENU's logic (`filtersMenu` in the `grid-table` contract): the
 * filters the page lists, each resolved BY NAME against the ones the table
 * was made with — the standard three and whatever the host registered, a
 * host's filter under a standard name replacing it — with what each is
 * handed, whether it is filtering now, and Reset for the lot.
 *
 * A name nothing is registered under shows nothing, and the console says
 * why — once per name: the list is configuration, read at runtime.
 */
import { useCallback, useMemo } from "react";
import type { MenuFilter } from "../contract";
import type { MenuFilterComponent, MenuFilterProps, MenuFilters } from "../options";
import { filtersBy, propertiesOf } from "./filter-choice";
import type { FilterChoiceView } from "./use-filter-choice";

/** One filter as the menu renders it. */
export interface MenuFilterEntry {
  key: string;
  name: string;
  /** What stands over the filter: `params.label`, when it has one. */
  label: string | undefined;
  /** The properties this filter names (`params.properties` or `params.id`): what it is counted and reset by. */
  properties: string[];
  /** Whether the table is filtered by one of them. */
  active: boolean;
  Filter: MenuFilterComponent;
  props: MenuFilterProps;
}

export interface FiltersMenuView {
  entries: MenuFilterEntry[];
  /** How many of them are filtering — what the button says. */
  count: number;
  /** Filter by nothing for every property the menu's filters name. */
  reset: () => void;
}

const NO_PARAMS: Record<string, unknown> = {};
const warned = new Set<string>();

function warnUnknown(name: string): void {
  if (warned.has(name)) return;
  warned.add(name);
  // eslint-disable-next-line no-console -- a runtime name has no boot-time report to land in
  console.warn(`grid-table: no menu filter is registered as "${name}" — it is left out`);
}

export function useFiltersMenu(
  configured: MenuFilter[],
  filters: MenuFilters,
  { choice, choose, clear, keepsPeriods }: Pick<FilterChoiceView, "choice" | "choose" | "clear" | "keepsPeriods">,
): FiltersMenuView | undefined {
  const entries = useMemo<MenuFilterEntry[]>(
    () =>
      configured.flatMap((filter, index) => {
        const Filter = filters[filter.name];
        if (Filter === undefined) {
          warnUnknown(filter.name);
          return [];
        }
        const params = filter.params ?? NO_PARAMS;
        const label = params["label"];
        const properties = propertiesOf(filter);
        return [
          {
            key: `${index}:${filter.name}`,
            name: filter.name,
            label: typeof label === "string" && label !== "" ? label : undefined,
            properties,
            active: properties.some((property) => filtersBy(choice, property)),
            Filter,
            props: { params, choice, choose, keepsPeriods },
          },
        ];
      }),
    [configured, filters, choice, choose, keepsPeriods],
  );
  // Reset is for the filters the menu SHOWS: a name nobody registered is left out, and so is what it names.
  const reset = useCallback(() => clear(entries.flatMap((entry) => entry.properties)), [clear, entries]);

  return useMemo(
    () =>
      // No filter to show — none listed, or none of the names known —: no menu, rather than a button that opens nothing.
      entries.length === 0 ? undefined : { entries, count: entries.filter((entry) => entry.active).length, reset },
    [entries, reset],
  );
}
