/**
 * The invoices of the "Row selection" page, as its two actions change them
 * (`selection/act-on-row`, `selection/act-on-selected`): plain functions, no
 * piece. The list lives in the STORE — this demo has no invoices server; a
 * real page would tell its server the KEYS and load the list again, never
 * trust a row the browser holds.
 */
import { z } from "zod";
import type { Store } from "@wirework/schema";
import { selectedKeysSchema } from "@wirework/widget-contracts";
import { sampleInvoices } from "@wirework/view-data-models-examples";

export const ROWS = "selection.rows";
export const SELECTED = "selection.selected";
export const LAST = "selection.last";

/** The list as the store holds it: read as data — rows with a key, whatever else they carry. */
const invoices = z.array(z.object({ id: z.string() }).passthrough());
type Row = z.infer<typeof invoices>[number];

/** `1 invoice`, `3 invoices`. */
const counted = (count: number): string => `${count} invoice${count === 1 ? "" : "s"}`;

/** What can be done with invoices, by the id a button says: what becomes of the list, and the words for it. */
const CHANGES = {
  "mark-paid": {
    apply: (rows: Row[], keys: ReadonlySet<string>): Row[] =>
      rows.map((row) => (keys.has(row.id) ? { ...row, status: "Paid" } : row)),
    done: (keys: readonly string[]) => `Marked ${keys.length === 1 ? keys[0] : counted(keys.length)} as paid`,
  },
  "mark-sent": {
    apply: (rows: Row[], keys: ReadonlySet<string>): Row[] =>
      rows.map((row) => (keys.has(row.id) ? { ...row, status: "Sent" } : row)),
    done: (keys: readonly string[]) => `Marked ${keys.length === 1 ? keys[0] : counted(keys.length)} as sent`,
  },
  remove: {
    apply: (rows: Row[], keys: ReadonlySet<string>): Row[] => rows.filter((row) => !keys.has(row.id)),
    done: (keys: readonly string[]) => `Deleted ${keys.length === 1 ? keys[0] : counted(keys.length)}`,
  },
} as const;

/** The ids of the buttons that change invoices. */
export const changeId = z.enum(["mark-paid", "mark-sent", "remove"]);
export type ChangeId = z.infer<typeof changeId>;

/**
 * One change done to the invoices with these keys: the list, what the page
 * says was done — and the selection without them, because what was acted on
 * is no longer what the user is choosing.
 */
export function changeInvoices(store: Store, id: ChangeId, keys: readonly string[]): void {
  const acted = new Set(keys);
  store.set(ROWS, CHANGES[id].apply(store.getAs(ROWS, invoices) ?? [], acted));
  store.set(
    SELECTED,
    (store.getAs(SELECTED, selectedKeysSchema) ?? []).filter((key) => !acted.has(key)),
  );
  store.set(LAST, CHANGES[id].done(keys));
}

/** The list as the page opened with, nothing selected. */
export function startOver(store: Store): void {
  store.set(ROWS, sampleInvoices());
  store.set(SELECTED, []);
  store.set(LAST, "Started over");
}
