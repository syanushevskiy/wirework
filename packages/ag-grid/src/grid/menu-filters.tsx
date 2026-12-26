/**
 * The STANDARD filters of the filters menu — one per kind of choice the
 * headers know, each the control the tables' filter bar has (the kit's
 * FilterControl) by the property its `params` name:
 *
 *  - `values`: `{ id, label?, options: [{ value, label? }] }` — a list to
 *    pick several of;
 *  - `text`:   `{ id, label? }` — a search field, applied by Enter or by
 *    leaving it;
 *  - `dates`:  `{ id, label?, time? }` — a period, each end a date and a
 *    time unless `time: false`.
 *
 * A host replaces one by registering its own under the same name
 * (`createAgGridTableWidget({ filters })`). `params` are configuration read
 * at runtime, so what is wrong with them is SAID where the control would
 * stand, never an empty line: a filter that names no `id`, a period on a
 * table that keeps none. Render-only: logic in useStandardFilter.
 */
import { FilterControl } from "@wirework/antd-widgets/table-kit";
import type { MenuFilterProps, MenuFilters } from "../options";
import { useStandardFilter, type StandardKind } from "./use-standard-filter";

/** Why a standard filter cannot filter, in words — the page author reads it in the menu. */
const PROBLEMS = {
  "no-id": "This filter names no property: its params need an id.",
  "no-periods": "This table keeps no periods: its filterBetween input is not bound.",
} as const;

function StandardFilter({ kind, ...props }: MenuFilterProps & { kind: StandardKind }) {
  const view = useStandardFilter(kind, props);
  return "problem" in view ? (
    <span className="ww-table__menu-filter-problem" data-filter-problem={view.problem} role="note">
      {PROBLEMS[view.problem]}
    </span>
  ) : (
    <FilterControl {...view.control} testId="table-menu-control" />
  );
}

export const ValuesMenuFilter = (props: MenuFilterProps) => <StandardFilter {...props} kind="values" />;
export const TextMenuFilter = (props: MenuFilterProps) => <StandardFilter {...props} kind="text" />;
export const DatesMenuFilter = (props: MenuFilterProps) => <StandardFilter {...props} kind="dates" />;

/** The filters every grid table has; a host's own are laid over them by name. */
export const STANDARD_MENU_FILTERS: MenuFilters = {
  values: ValuesMenuFilter,
  text: TextMenuFilter,
  dates: DatesMenuFilter,
};

/** The standard filters with the host's over them — made once, where the table is made. */
export function menuFiltersOf(own: MenuFilters | undefined): MenuFilters {
  return own === undefined ? STANDARD_MENU_FILTERS : { ...STANDARD_MENU_FILTERS, ...own };
}
