/**
 * WHAT A PRESS ON A ROW IS FOR, as two settings of the tables say it
 * (doc/ADR/0007-row-window-and-header-filters.md, "A row that is its link"):
 *
 *  - `rowLink` — the property of a column whose cell is a link: the whole
 *    ROW is then that link. A plain click anywhere on it (and Enter on it)
 *    is `row-selected` and, after it, `link-clicked` with the column's
 *    address for the row — what a click on the link itself says.
 *  - `cellSelectionKey: "modifier"` — cells are selected only with a key
 *    held: Command on macOS, Ctrl or the Windows key elsewhere; Shift
 *    reaches from the selection's first cell as it always did. A press with
 *    such a key is the CELLS' alone, a plain one the ROW's alone — without
 *    it every press is both, and a row that is a link would select a cell
 *    on its way to another page.
 *
 * Pure: no React, no DOM. use-table-rows.ts and use-cell-selection.ts ask.
 */
import {
  appPathSchema,
  cellHref,
  type CellSelectionKey,
  type TableColumn,
  type TableRow,
} from "@wirework/widget-contracts";

/** What of a press decides whose it is: the button, and the keys held with it. */
export interface PressKeys {
  button: number;
  metaKey: boolean;
  ctrlKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
}

/** What a table's settings say of a press on a row. */
export interface RowRules {
  /** The link column the row's click follows: its property and its address pattern. */
  link: { property: string; to: string } | undefined;
  /** Cells are selected only with a key held: a press with one is the cells', never the row's. */
  keyed: boolean;
  /** `rowLink` names a column that is no link column: said once, the rows then only select. */
  problem: string | undefined;
}

export const NO_ROW_RULES: RowRules = { link: undefined, keyed: false, problem: undefined };

/**
 * The rules, from the columns the table knows (hidden ones too: a row leads where it leads whatever the column
 * menu shows) and the settings. With the cell selection off there are no cells to select: every press is the row's.
 */
export function rowRulesOf(
  columns: readonly TableColumn[],
  rowLink: string,
  cellSelection: boolean,
  key: CellSelectionKey,
): RowRules {
  const keyed = cellSelection && key === "modifier";
  if (rowLink === "") return keyed ? { ...NO_ROW_RULES, keyed } : NO_ROW_RULES;
  const cell = columns.find((column) => column.property === rowLink)?.cell;
  if (cell?.kind !== "link") {
    // No columns yet (a table the server describes, before its first answer) is nothing to complain of.
    const problem =
      columns.length === 0 ? undefined : `rowLink names "${rowLink}", which is no column with a link cell`;
    return { link: undefined, keyed, problem };
  }
  return { link: { property: rowLink, to: cell.to }, keyed, problem: undefined };
}

/** A key that makes a press the cells': Command or the Windows key, Ctrl — and Shift, which reaches further. */
const selectingKey = (keys: Pick<PressKeys, "metaKey" | "ctrlKey" | "shiftKey">): boolean =>
  keys.metaKey || keys.ctrlKey || keys.shiftKey;

/** Whether a press with these keys SELECTS CELLS. */
export const pressSelectsCells = (keyed: boolean, keys: Pick<PressKeys, "metaKey" | "ctrlKey" | "shiftKey">): boolean =>
  !keyed || selectingKey(keys);

/** Whether a click on a row with these keys is the ROW's — `row-selected`, and its link. */
export const clickIsTheRows = (rules: RowRules, keys: Pick<PressKeys, "metaKey" | "ctrlKey" | "shiftKey">): boolean =>
  !(rules.keyed && selectingKey(keys));

/** A click with nothing held: the one a link is followed by (anything else is the browser's, or the cells'). */
export const plainClick = (keys: PressKeys): boolean =>
  keys.button === 0 && !keys.metaKey && !keys.ctrlKey && !keys.shiftKey && !keys.altKey;

/**
 * Where a row leads as a whole: its link column's address for this row — for a plain click, or the keyboard's
 * Enter (no keys). Nothing where the table's rows are no links, a slot of the address has no value in this row,
 * or the address is not one of the application's.
 */
export function rowAddress(
  rules: RowRules,
  row: TableRow,
  keys?: PressKeys,
): { href: string; property: string } | undefined {
  if (rules.link === undefined || (keys !== undefined && !plainClick(keys))) return undefined;
  const href = cellHref(rules.link.to, row);
  if (href === undefined || !appPathSchema.safeParse(href).success) return undefined;
  return { href, property: rules.link.property };
}
