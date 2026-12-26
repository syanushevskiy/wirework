/**
 * A BULK action (doc/ADR/0031-row-selection-and-bulk-actions.md): the table's
 * `toolbar-action` reaction calls this with the tool that acted, what it
 * says of itself and the KEYS of the rows selected. Three tools arrive here:
 * the standard `button` that changes invoices (`detail.id`), the standard
 * `button` "Start over", and the page's own `selection-remind`, which says
 * how (`detail.by`). Anything else is left alone.
 */
import { z } from "zod";
import { selectedKeysSchema } from "@wirework/widget-contracts";
import { defineAction } from "@app/services";
import { LAST, changeId, changeInvoices, startOver } from "../shared/invoices";

/** A button that changes the invoices selected: which change, and to which rows — at least one. */
const change = z.object({
  name: z.literal("button"),
  detail: z.object({ id: changeId }),
  keys: selectedKeysSchema.min(1),
});
/** The button "Start over": it needs no selection. */
const restore = z.object({ name: z.literal("button"), detail: z.object({ id: z.literal("restore") }) });
/** The page's own tool: a reminder about the invoices selected, and how it is sent. */
const remind = z.object({
  name: z.literal("selection-remind"),
  detail: z.object({ by: z.enum(["email", "SMS"]) }),
  keys: selectedKeysSchema.min(1),
});

export default defineAction({
  name: "selection/act-on-selected",
  description:
    'Do what a tool of the invoices\' bar says to the rows selected (the event\'s keys): the button "mark-paid" or "remove", the button "restore" (the list as it began), or the reminder the page\'s own tool asks for — and say it at selection.last',
  uses: [],
  handler:
    () =>
    ({ store, event }) => {
      const changed = change.safeParse(event.payload);
      if (changed.success) return changeInvoices(store, changed.data.detail.id, changed.data.keys);
      if (restore.safeParse(event.payload).success) return startOver(store);
      const reminded = remind.safeParse(event.payload);
      if (!reminded.success) return;
      // A reminder changes no invoice: the rows stay selected for whatever comes next.
      const { keys, detail } = reminded.data;
      store.set(LAST, `Sent ${keys.length} reminder${keys.length === 1 ? "" : "s"} by ${detail.by}`);
    },
});
