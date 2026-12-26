/**
 * ALL header logic of the grid table (guidelines: render-only components):
 * what one column's header offers — its sorting and the order it stands in,
 * its filter (none while the setting is off, and no period while periods
 * have nowhere to live) — and what the grid's own header CELL is told about
 * it: AG Grid makes that element, so its name, the order and the pinned edge
 * are attributes set on it, for a screen reader and for whoever reads the
 * page as the tables' headers are read.
 */
import { useCallback, useContext, useEffect, type MouseEvent } from "react";
import {
  NO_DATES,
  type ColumnFilter,
  type ColumnPin,
  type DateRange,
  type TableColumn,
} from "@wirework/widget-contracts";
import type { ColumnChoice, FilterChoice } from "@wirework/antd-widgets/table-kit";
import { HeadContext } from "./context";
import { NO_FILTERS } from "./filter-choice";

const NO_CHOICE = NO_FILTERS;
const nothing = (): void => undefined;

export interface GridHeaderView {
  sortable: boolean;
  /** The order the column stands in, if any. */
  direction: "ASC" | "DESC" | undefined;
  sort: (event: MouseEvent<HTMLElement>) => void;
  /** The filter the header offers. */
  filter: ColumnFilter | undefined;
  choice: FilterChoice;
  choose: (property: string, next: ColumnChoice) => void;
  /** The filter shown as a control under the title (`filterRow`), and what that control is given. */
  rowFilter: ColumnFilter | undefined;
  row: { values: string[]; text: string; period: DateRange; change: (next: ColumnChoice) => void };
}

const NONE: string[] = [];

const ARIA_SORT = { ASC: "ascending", DESC: "descending" } as const;

/** The part of a header that is its filter's: the trigger (grid-header.tsx marks it). */
export const HEADER_FILTER = "[data-header-filter]";

/** The name of the grid's own header cell, for a screen reader: an attribute of an element the grid makes. */
export function useHeaderName(cell: HTMLElement, name: string): void {
  useEffect(() => {
    cell.setAttribute("aria-label", name);
  }, [cell, name]);
}

export function useGridHeader(column: TableColumn, pinned: ColumnPin | undefined, cell: HTMLElement): GridHeaderView {
  const head = useContext(HeadContext);
  const offered = head?.offered === true;
  const sortable = offered && column.sortable === true;
  const direction = sortable ? head.order[column.property] : undefined;
  // A period has nowhere to live while the `filterBetween` port is unbound: such a table offers none.
  const filterable =
    column.filter === undefined || (column.filter.kind === "dates" && head?.keepsPeriods !== true)
      ? undefined
      : column.filter;
  const filter = offered ? filterable : undefined;
  // The FILTER ROW: the same filter as a control under the title, always in view — whether or not the headers
  // offer their dropdowns; both show one choice.
  const rowFilter = head?.filterRow === true ? filterable : undefined;
  const choice = head?.choice ?? NO_CHOICE;
  const choose = head?.choose ?? nothing;
  const change = useCallback((next: ColumnChoice) => choose(column.property, next), [choose, column.property]);

  // The grid's header cell is named by the title alone — it holds the filter's trigger too.
  useHeaderName(cell, column.title);
  // Pinned: the grid keeps the column at that edge; its header says so, as the tables' headers do.
  useEffect(() => {
    if (pinned === undefined) cell.removeAttribute("data-pinned");
    else cell.setAttribute("data-pinned", pinned);
  }, [cell, pinned]);
  // The order, for a screen reader. The grid says a column's order on the same attribute — its OWN order, which
  // it never has here (the server sorts) — and takes the attribute away whenever it looks at the column again (a
  // header dragged): what the server sorted by is said again each time.
  useEffect(() => {
    if (!sortable) {
      cell.removeAttribute("aria-sort");
      return undefined;
    }
    const said = direction === undefined ? "none" : ARIA_SORT[direction];
    const say = () => {
      if (cell.getAttribute("aria-sort") !== said) cell.setAttribute("aria-sort", said);
    };
    say();
    if (typeof MutationObserver === "undefined") return undefined;
    const watch = new MutationObserver(say);
    watch.observe(cell, { attributes: true, attributeFilter: ["aria-sort"] });
    return () => watch.disconnect();
  }, [cell, sortable, direction]);

  const property = column.property;
  const sortBy = head?.sort;
  const sort = useCallback(
    (event: MouseEvent<HTMLElement>) => {
      // Only a click ON the header sorts. The box its filter opens is elsewhere in the page, yet a click in it is
      // a click "inside" the header to React (events bubble through the portal the box is in); and the trigger is
      // the filter's own. Told apart here, never by stopping the event — Escape and a press outside are heard by
      // listeners on the document, which an event stopped on its way would not reach.
      const { target } = event;
      if (!(target instanceof Element) || !event.currentTarget.contains(target)) return;
      if (target.closest(HEADER_FILTER) !== null) return;
      sortBy?.(property);
    },
    [sortBy, property],
  );

  // The keyboard sorts too: the grid's header cell takes the focus (its own header navigation), and Enter on it
  // is a click on the title. Heard on the grid's element — the widget's own are inside it and hold no focus.
  useEffect(() => {
    if (!sortable || sortBy === undefined) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.target !== cell) return;
      event.preventDefault();
      sortBy(property);
    };
    cell.addEventListener("keydown", onKey);
    return () => cell.removeEventListener("keydown", onKey);
  }, [cell, sortable, sortBy, property]);

  return {
    sortable,
    direction,
    sort,
    filter,
    choice,
    choose,
    rowFilter,
    row: {
      values: choice.filterIn[column.property] ?? NONE,
      text: choice.filterLike[column.property] ?? "",
      period: choice.filterBetween[column.property] ?? NO_DATES,
      change,
    },
  };
}
