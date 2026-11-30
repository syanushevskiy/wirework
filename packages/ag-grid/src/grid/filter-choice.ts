/**
 * The FILTER CHOICE and the ORDER as pure functions — what the headers, the
 * bar and the filters menu of the grid table share with the antd tables'
 * headers (the table kit's `filterChoice`), plus what only this table needs:
 * a sort that goes round, and a choice with some properties taken out.
 */
import type { ColumnOrder } from "@wirework/widget-contracts";
import type { FilterChoice } from "@wirework/antd-widgets/table-kit";
import type { MenuFilter } from "../contract";

/** Nothing filtered by — what "Reset Filters" asks for. */
export const NO_FILTERS: FilterChoice = { filterIn: {}, filterLike: {}, filterBetween: {} };

/** A click on a sortable header: ascending, then descending, then not at all — one column at a time. */
export function nextOrder(order: ColumnOrder, property: string): ColumnOrder {
  const now = order[property];
  if (now === undefined) return { [property]: "ASC" };
  return now === "ASC" ? { [property]: "DESC" } : {};
}

const without = <Value>(group: Record<string, Value>, properties: ReadonlySet<string>): Record<string, Value> =>
  Object.fromEntries(Object.entries(group).filter(([property]) => !properties.has(property)));

/** The choice with nothing chosen for `properties` — everything else as it was. */
export function withoutProperties(choice: FilterChoice, properties: readonly string[]): FilterChoice {
  const gone = new Set(properties);
  return {
    filterIn: without(choice.filterIn, gone),
    filterLike: without(choice.filterLike, gone),
    filterBetween: without(choice.filterBetween, gone),
  };
}

/** Whether the choice filters by a property: values chosen, a text, or a period with an end. */
export function filtersBy(choice: FilterChoice, property: string): boolean {
  const [from, to] = choice.filterBetween[property] ?? ["", ""];
  return (
    (choice.filterIn[property]?.length ?? 0) > 0 ||
    (choice.filterLike[property] ?? "") !== "" ||
    from !== "" ||
    to !== ""
  );
}

/**
 * The properties a filter of the filters menu filters by, as its `params`
 * name them: `properties` (a filter of several) or `id` — none when it names
 * neither (such a filter is not counted, and Reset leaves it alone).
 */
export function propertiesOf({ params }: MenuFilter): string[] {
  const several = params?.["properties"];
  if (Array.isArray(several)) return several.filter((property): property is string => typeof property === "string");
  const one = params?.["id"];
  return typeof one === "string" && one !== "" ? [one] : [];
}
