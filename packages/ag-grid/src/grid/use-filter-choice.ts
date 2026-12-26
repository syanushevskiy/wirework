/**
 * What the grid table is FILTERED and SORTED by, and the ways to change it —
 * the headers', the bar's and the filters menu's one choice. Controlled: read
 * from the `filterIn`, `filterLike`, `filterBetween` and `orderBy` ports,
 * and every change EMITS `filter-changed` with all three filters, whole —
 * nothing empty in them — or `sort-changed` with the whole order. The
 * reactions write them back and ask for the rows again.
 */
import { useCallback, useMemo } from "react";
import type { Emit, ReadableStore } from "@wirework/schema";
import { usePort } from "@wirework/react";
import type { ColumnOrder, FilterValues, PeriodValues, SearchValues } from "@wirework/widget-contracts";
import {
  filterChoice,
  isFiltered,
  type ColumnChoice,
  type FilterChoice,
  type HeaderEvents,
  type TablePaths,
  type TablePorts,
} from "@wirework/antd-widgets/table-kit";
import { NO_FILTERS, nextOrder, withoutProperties } from "./filter-choice";

export interface FilterChoiceView {
  /** Everything filtered by now. */
  choice: FilterChoice;
  /** The order the rows are sorted in: one column at most. */
  order: ColumnOrder;
  /** Change ONE property's choice; everything else stays as it is. */
  choose: (property: string, next: ColumnChoice) => void;
  /** Filter by nothing for these properties. */
  clear: (properties: readonly string[]) => void;
  /** A click on a sortable header: ascending, descending, not at all. */
  sort: (property: string) => void;
  filtered: boolean;
  resetFilters: () => void;
  /** Whether a period has somewhere to live: the `filterBetween` port is bound. */
  keepsPeriods: boolean;
}

const NOTHING_CHOSEN: FilterValues = {};
const NOTHING_SEARCHED: SearchValues = {};
const NO_PERIODS: PeriodValues = {};
const NO_ORDER: ColumnOrder = {};

export function useFilterChoice(
  store: ReadableStore,
  emit: Emit<HeaderEvents>,
  paths: Pick<TablePaths, "filterIn" | "filterLike" | "filterBetween" | "orderBy">,
  ports: Pick<TablePorts, "filterIn" | "filterLike" | "filterBetween" | "orderBy">,
): FilterChoiceView {
  const filterIn = usePort(store, paths.filterIn, ports.filterIn) ?? NOTHING_CHOSEN;
  const filterLike = usePort(store, paths.filterLike, ports.filterLike) ?? NOTHING_SEARCHED;
  const filterBetween = usePort(store, paths.filterBetween, ports.filterBetween) ?? NO_PERIODS;
  const order = usePort(store, paths.orderBy, ports.orderBy) ?? NO_ORDER;
  const choice = useMemo<FilterChoice>(
    () => ({ filterIn, filterLike, filterBetween }),
    [filterIn, filterLike, filterBetween],
  );

  const choose = useCallback(
    (property: string, next: ColumnChoice) => emit("filter-changed", filterChoice(choice, property, next)),
    [emit, choice],
  );
  const clear = useCallback(
    (properties: readonly string[]) => emit("filter-changed", withoutProperties(choice, properties)),
    [emit, choice],
  );
  // The order is read where it is KEPT at the moment of the press, not from the last render: a second press that
  // comes before the first one's order was rendered (Enter twice on a header) goes on from it, not over it again.
  const orderPath = paths.orderBy;
  const orderValue = ports.orderBy.value;
  const sort = useCallback(
    (property: string) => {
      const now = orderPath === undefined ? undefined : store.getAs(orderPath, orderValue);
      emit("sort-changed", { orderBy: nextOrder(now ?? NO_ORDER, property) });
    },
    [emit, store, orderPath, orderValue],
  );
  const resetFilters = useCallback(() => emit("filter-changed", NO_FILTERS), [emit]);
  const filtered = useMemo(() => isFiltered(choice), [choice]);

  return {
    choice,
    order,
    choose,
    clear,
    sort,
    filtered,
    resetFilters,
    keepsPeriods: paths.filterBetween !== undefined,
  };
}
