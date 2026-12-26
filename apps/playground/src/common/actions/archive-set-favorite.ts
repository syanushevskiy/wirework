/**
 * The archive's STAR (doc/ADR/0020-row-actions.md): a table's `row-action`
 * reaction calls this. The server is told the run's KEY and the state asked
 * for — never a field of the row, which is only what the browser holds —
 * and once it answered, that one row is patched where the table reads it:
 * no list request. Another row action of the same table arrives here too
 * (reactions have no conditions): it is not this action's and is left
 * alone. Common, because two pages show the archive.
 */
import { z } from "zod";
import { tableRowsSchema } from "@wirework/widget-contracts";
import { defineAction } from "@app/services";

/** What the standard `favorite` row action says when it is used: which row, and the state asked for. */
const favoriteAsked = z.object({
  name: z.literal("favorite"),
  key: z.string().min(1),
  detail: z.object({ active: z.boolean() }),
});

/** A list's root in the store, as a reaction names it (`with: { into }`): one segment, as the loader's `into` is. */
const storeRoot = z.string().regex(/^[a-z][a-z0-9-]*$/);

export default defineAction({
  name: "archive/set-favorite",
  description:
    'Mark the run a row action named "favorite" was used on as a favourite, or not (detail.active), on the server and in <into>.data — infinite-list.data unless the reaction says another list (with: { into })',
  uses: ["archive"],
  handler:
    ({ archive }) =>
    async ({ store, event, args }) => {
      const asked = favoriteAsked.safeParse(event.payload);
      if (!asked.success) return;
      const { key, detail } = asked.data;
      // Which list shows the archive: the page's own word, a store root — the grid's page has its own.
      const into = storeRoot.safeParse(args["into"]);
      const rowsPath = `${into.success ? into.data : "infinite-list"}.data`;
      await archive.setFavorite(key, detail.active);
      const rows = store.getAs(rowsPath, tableRowsSchema) ?? [];
      store.set(
        rowsPath,
        rows.map((row) => (String(row.id) === key ? { ...row, favorite: detail.active } : row)),
      );
    },
});
