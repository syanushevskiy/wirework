/**
 * A row's own button (doc/ADR/0031-row-selection-and-bulk-actions.md): the
 * table's `row-action` reaction calls this. The standard `button` — and an
 * item of the standard `menu`, the row's three dots — says which it was
 * (`detail.id`) and on which row (`key`); every row action of the table
 * arrives here (reactions have no conditions), and one that is not a button
 * this page knows is left alone.
 */
import { z } from "zod";
import { defineAction } from "@app/services";
import { changeId, changeInvoices } from "../shared/invoices";

const pressed = z.object({
  name: z.enum(["button", "menu"]),
  key: z.string().min(1),
  detail: z.object({ id: changeId }),
});

export default defineAction({
  name: "selection/act-on-row",
  description:
    'Do what a row\'s button, or an item of its three dots\' menu, says to that invoice — detail.id "mark-paid", "mark-sent" or "remove" — in selection.rows, and say it at selection.last',
  uses: [],
  handler:
    () =>
    ({ store, event }) => {
      const asked = pressed.safeParse(event.payload);
      if (asked.success) changeInvoices(store, asked.data.detail.id, [asked.data.key]);
    },
});
