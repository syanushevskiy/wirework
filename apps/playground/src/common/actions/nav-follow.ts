/**
 * Go where the event's link points (a table's `link-clicked`): like
 * `nav/go`, only ever to an address of the application (appPathSchema).
 */
import { z } from "zod";
import { getPath } from "@wirework/schema";
import { appPathSchema } from "@wirework/widget-contracts";
import { defineAction } from "@app/services";

export default defineAction({
  name: "nav/follow",
  description: "Open the address the event carries (a table's link-clicked)",
  params: z.object({}).strict(),
  uses: ["navigator"],
  handler:
    ({ navigator }) =>
    ({ event }) => {
      const href = appPathSchema.safeParse(getPath(event.payload, "href"));
      if (!href.success) throw new Error(`nav/follow: the event "${event.name}" carries no address of the application`);
      navigator.go(href.data);
    },
});
