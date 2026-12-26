/**
 * What the two antd tables (antd-table, antd-infinite-table) SHARE: the
 * columns (bound, configured, or one per field of the first row), one row
 * per record keyed by its `rowKey` property, each cell as its column's
 * `cell` says (TableCell), and the row props that turn a click into an
 * intent: `row-selected` for the row, or `link-clicked` for a plain click
 * on a link cell — the ONE place a click is decided, so a renderer the host
 * registered needs nothing of its own: interactive content inside a cell
 * (a link, a button, a form control) OWNS its click and never selects the
 * row. Hooks and pure helpers; each table's own hook composes them.
 */
import { createElement, useCallback, useEffect, useMemo, type MouseEvent, type TdHTMLAttributes } from "react";
import type { TableColumnType, TableProps } from "antd";
import { getPath, type Emit, type PortDefinition, type ReadableStore } from "@wirework/schema";
import { usePort } from "@wirework/react";
import {
  appPathSchema,
  cellText,
  columnWidth,
  type CellSelectionKey,
  type tableEvents,
  type TableColumn,
  type TableRow,
} from "@wirework/widget-contracts";
import {
  clickIsTheRows,
  NO_ROW_RULES,
  plainClick,
  rowAddress,
  rowRulesOf,
  type PressKeys,
  type RowRules,
} from "../row-click";
import { TableCell } from "../widgets/table-cells";
import type { TableCellRenderers } from "./use-table-cell";

/** One rendered row: its identity, the record, and its place among the rows held (from 0). */
export interface RenderedRow {
  key: string;
  row: TableRow;
  index: number;
}

/** The events a row emits — the part of every table kind's events a row click decides. */
export type RowEvents = Pick<typeof tableEvents, "row-selected" | "link-clicked">;

export const NO_ROWS: TableRow[] = [];
export const NO_CELLS: TableCellRenderers = {};

/** Content inside a cell that owns its clicks: the row must not react to them. */
export const INTERACTIVE = "a[href], button, input, select, textarea, [role='button']";

/** The row's own key, or its position when it has none (not stable — configure rowKey). */
function keyOf(row: TableRow, rowKey: string, index: number): string {
  const key = getPath(row, rowKey);
  return key === undefined || key === null || key === "" ? String(index) : String(key);
}

/**
 * What a click on a row landed on: the ROW itself, some interactive CONTROL
 * inside a cell (its own business), or a LINK — with its address, the
 * cell's property, and whether the page should follow it: a plain left
 * click on an address of the application. Anything else on a link (a
 * modifier, the middle button, another origin) is left to the browser.
 */
export type Clicked =
  { on: "row" } | { on: "control" } | { on: "link"; href: string; property: string; follow: boolean };

/** What of a click decides whether a link is followed: the button, and the keys held with it. */
export type ClickKeys = PressKeys;

/**
 * The decision itself, without React: what a click on `target` landed on,
 * inside the element that stands for the row (`within`) — for a table whose
 * rows another library renders and hands a DOM event (table-kit.ts).
 */
export function clickedOn(target: EventTarget | null, within: Element, keys: ClickKeys): Clicked {
  // A click React brings up from a box a cell OPENED outside the row (a question's OK, a menu) is that box's own.
  if (target instanceof Node && !within.contains(target)) return { on: "control" };
  const control = target instanceof Element ? target.closest(INTERACTIVE) : null;
  if (control === null || !within.contains(control)) return { on: "row" };
  if (!control.matches("a[href]")) return { on: "control" };
  const href = control.getAttribute("href") ?? "";
  const property = control.closest("[data-property]")?.getAttribute("data-property") ?? "";
  return { on: "link", href, property, follow: plainClick(keys) && appPathSchema.safeParse(href).success };
}

/** Shared with the descriptions widget, whose fields show the same cells: one decision of what a click landed on. */
export function clicked(event: MouseEvent<HTMLElement>): Clicked {
  return clickedOn(event.target, event.currentTarget, event);
}

/**
 * The columns a table shows: a bound columns port wins (a table the server
 * describes); a missing, empty or malformed one shows the setting's; without
 * any, one per field of the first row — recomputed only when those change.
 */
export function useTableColumns(
  store: ReadableStore,
  path: string | undefined,
  port: PortDefinition<TableColumn[]>,
  configured: TableColumn[],
  rows: TableRow[],
): TableColumn[] {
  const bound = usePort(store, path, port);
  const chosen = bound !== undefined && bound.length > 0 ? bound : configured;
  const firstRowFields = Object.keys(rows[0] ?? {}).join("\n");
  return useMemo<TableColumn[]>(
    () =>
      chosen.length > 0
        ? chosen
        : firstRowFields
            .split("\n")
            .filter(Boolean)
            .map((field) => ({ title: field, property: field })),
    [chosen, firstRowFields],
  );
}

/** One rendered row per record, keyed by its `rowKey` property. */
export function useRenderedRows(rows: TableRow[], rowKey: string): RenderedRow[] {
  return useMemo<RenderedRow[]>(
    () => rows.map((row, index) => ({ key: keyOf(row, rowKey, index), row, index })),
    [rows, rowKey],
  );
}

/** What every antd column of a table has: its key, header, cells and the cell's data attributes. */
export function antdColumnOf(
  column: TableColumn,
  index: number,
  cells: TableCellRenderers,
  rowKey: string,
  /** The cell selection's attributes of a cell of this column (use-cell-selection.ts), when cells are selected. */
  selection?: (column: number, rendered: RenderedRow) => Readonly<Record<string, string | undefined>>,
): TableColumnType<RenderedRow> {
  return {
    // (Its KEY is whoever orders the columns' to give — one that stays with the column when it moves:
    // `columnKeys` of column-state.ts, in use-table-headers.ts.)
    // The title stays TEXT: antd names the header by it for screen readers.
    title: column.title,
    // (What the header CELL says of itself — its title whole, its pin, its drag — is use-table-headers.ts's.)
    // The width the table's least width is the sum of (tableWidth): narrower than that, the table scrolls sideways.
    width: columnWidth(column, rowKey),
    render: (_, rendered) =>
      createElement(TableCell, { column, row: rendered.row, value: getPath(rendered.row, column.property), cells }),
    onCell: (rendered) =>
      ({
        // A cell is one line, cut where it does not fit: what its tip then says (use-cell-tip.ts).
        "data-tip": cellText(getPath(rendered.row, column.property)) || undefined,
        "data-property": column.property,
        "data-cell": column.cell?.kind ?? "text",
        ...selection?.(index, rendered),
      }) as TdHTMLAttributes<HTMLElement>,
  };
}

const warned = new Set<string>();

/**
 * What the table's settings say of a press on a row (row-click.ts): whether the row is a link (`rowLink`) and
 * whether cells wait for a key (`cellSelectionKey`). A `rowLink` that names no link column is said once, in the
 * console — columns arrive at runtime, so no boot check saw it —, and the rows then only select.
 */
export function useRowRules(
  columns: TableColumn[],
  rowLink: string,
  cellSelection: boolean,
  cellSelectionKey: CellSelectionKey,
): RowRules {
  const rules = useMemo(
    () => rowRulesOf(columns, rowLink, cellSelection, cellSelectionKey),
    [columns, rowLink, cellSelection, cellSelectionKey],
  );
  const { problem } = rules;
  useEffect(() => {
    if (problem === undefined || warned.has(problem)) return;
    warned.add(problem);
    // eslint-disable-next-line no-console -- a runtime column list has no boot-time report to land in
    console.warn(`table: ${problem} — a row click only selects`);
  }, [problem]);
  return rules;
}

/** The row was chosen — a click on it, or the keyboard's Enter: `row-selected`, and where the row leads, if it does. */
function rowChosen(emit: Emit<RowEvents>, rules: RowRules, rendered: RenderedRow, keys?: PressKeys): void {
  emit("row-selected", { key: rendered.key, row: rendered.row });
  const leads = rowAddress(rules, rendered.row, keys);
  if (leads !== undefined) emit("link-clicked", { ...leads, key: rendered.key, row: rendered.row });
}

/**
 * A click on a row, decided — what the page hears of it, whatever renders the row (table-kit.ts): the row's own
 * (`row-selected`, then its link when the row is one), a link's the page follows, a control's own business, or —
 * where cells wait for a key and one is held — the cells' alone.
 */
export function rowClicked(
  emit: Emit<RowEvents>,
  rules: RowRules,
  rendered: RenderedRow,
  target: Clicked,
  event: PressKeys & { preventDefault: () => void },
): void {
  if (target.on === "row") {
    if (clickIsTheRows(rules, event)) rowChosen(emit, rules, rendered, event);
  } else if (target.on === "link" && target.follow) {
    event.preventDefault();
    emit("link-clicked", { href: target.href, key: rendered.key, property: target.property, row: rendered.row });
  }
}

/** Enter or Space on a row: it is chosen as a plain click chooses it. */
export function rowEntered(emit: Emit<RowEvents>, rules: RowRules, rendered: RenderedRow): void {
  rowChosen(emit, rules, rendered);
}

/** The row props: identity for tests, keyboard reach, and the click decided in one place. */
export function useRowProps(
  emit: Emit<RowEvents>,
  rules: RowRules = NO_ROW_RULES,
): NonNullable<TableProps<RenderedRow>["onRow"]> {
  return useCallback<NonNullable<TableProps<RenderedRow>["onRow"]>>(
    (rendered) => ({
      "data-testid": "table-row",
      "data-row-key": rendered.key,
      // A row can be reached and selected by keyboard: Tab to it, Enter or Space selects (a control inside keeps its own keys).
      tabIndex: 0,
      onKeyDown: (event) => {
        if (event.target !== event.currentTarget || (event.key !== "Enter" && event.key !== " ")) return;
        event.preventDefault();
        rowEntered(emit, rules, rendered);
      },
      onClick: (event) => rowClicked(emit, rules, rendered, clicked(event), event),
    }),
    [emit, rules],
  );
}
