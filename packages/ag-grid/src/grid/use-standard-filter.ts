/**
 * ALL logic of a STANDARD menu filter (menu-filters.tsx): what its `params`
 * say it filters by and offers, what is chosen for that property, and the
 * way to change it — or what is wrong with the params, as a code the
 * component says in words.
 */
import { useCallback, useMemo } from "react";
import { NO_DATES, choiceOptionsSchema, type ColumnFilter } from "@wirework/widget-contracts";
import type { ColumnChoice, HeaderFilterProps } from "@wirework/antd-widgets/table-kit";
import type { MenuFilterProps } from "../options";

/** The kinds of choice a standard filter makes: the three the headers know. */
export type StandardKind = ColumnFilter["kind"];

export type StandardFilterView =
  | { control: HeaderFilterProps }
  /** The params name no property (`no-id`); a period on a table whose `filterBetween` is unbound (`no-periods`). */
  | { problem: "no-id" | "no-periods" };

const NONE: string[] = [];

/** What the params offer, in a column filter's own terms; `options` that are no options offer none. */
function filterOf(kind: StandardKind, params: Record<string, unknown>): ColumnFilter {
  if (kind === "text") return { kind };
  if (kind === "dates") return { kind, time: params["time"] !== false };
  const options = choiceOptionsSchema.safeParse(params["options"]);
  return { kind, options: options.success ? options.data : [] };
}

export function useStandardFilter(
  kind: StandardKind,
  { params, choice, choose, keepsPeriods }: MenuFilterProps,
): StandardFilterView {
  const id = typeof params["id"] === "string" ? params["id"] : "";
  const label = params["label"];
  const filter = useMemo(() => filterOf(kind, params), [kind, params]);
  const change = useCallback((next: ColumnChoice) => choose(id, next), [choose, id]);

  if (id === "") return { problem: "no-id" };
  if (kind === "dates" && !keepsPeriods) return { problem: "no-periods" };
  return {
    control: {
      title: typeof label === "string" && label !== "" ? label : id,
      property: id,
      filter,
      values: choice.filterIn[id] ?? NONE,
      text: choice.filterLike[id] ?? "",
      period: choice.filterBetween[id] ?? NO_DATES,
      change,
    },
  };
}
