/**
 * The arithmetic of ROW SELECTION (doc/ADR/0031-row-selection-and-bulk-actions.md),
 * without React: what the keys selected become when a checkbox is pressed —
 * one row's, a range's with Shift, the header's for every row held. Pure:
 * `keys` are the rows selected in the order they were selected, `order` the
 * keys of the rows the table holds, in the list's order. A table may hold
 * thousands of rows and have them all selected: membership is a Set's.
 */

/** Of the rows a table holds: none, some or all are selected — what the header's checkbox shows. */
export type HeldSelection = "none" | "some" | "all";

export function heldSelection(keys: readonly string[], order: readonly string[]): HeldSelection {
  const selected = new Set(keys);
  const count = order.filter((key) => selected.has(key)).length;
  if (count === 0) return "none";
  return count === order.length ? "all" : "some";
}

/** The keys with these added after them — each once — or taken away. */
const withKeys = (keys: readonly string[], added: readonly string[]): string[] => {
  const selected = new Set(keys);
  return [...keys, ...added.filter((key) => !selected.has(key))];
};
const withoutKeys = (keys: readonly string[], removed: readonly string[]): string[] => {
  const gone = new Set(removed);
  return keys.filter((key) => !gone.has(key));
};

/** One row's checkbox pressed: selected when it was not, let go when it was. */
export const toggledKey = (keys: readonly string[], key: string): string[] =>
  keys.includes(key) ? withoutKeys(keys, [key]) : withKeys(keys, [key]);

/**
 * A checkbox pressed with Shift: every row from the last one pressed
 * (`anchor`) to this one takes the state the press gives this row. Without
 * an anchor among the rows held it is a press like any other.
 */
export function toggledRange(
  keys: readonly string[],
  order: readonly string[],
  anchor: string | undefined,
  key: string,
): string[] {
  const from = anchor === undefined ? -1 : order.indexOf(anchor);
  const to = order.indexOf(key);
  if (from < 0 || to < 0) return toggledKey(keys, key);
  const range = order.slice(Math.min(from, to), Math.max(from, to) + 1);
  return keys.includes(key) ? withoutKeys(keys, range) : withKeys(keys, range);
}

/** The header's checkbox pressed: every row held selected — or, when they all are, every one of them let go. */
export const toggledAll = (keys: readonly string[], order: readonly string[]): string[] =>
  heldSelection(keys, order) === "all" ? withoutKeys(keys, order) : withKeys(keys, order);

/** Whether two selections are the same keys in the same order: a press that changed nothing is no change. */
export const sameKeys = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((key, index) => key === b[index]);
