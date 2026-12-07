/**
 * The Wirework admin's button (doc/ADR/0012-roles.md): a role-only ACTION
 * is a server call the session must be allowed — never a store write a
 * condition hides. The fake server refuses every other session.
 */
import { defineAction } from "@app/services";

export default defineAction({
  name: "runs/delete-selected",
  description: "Delete the run at pagination.selected on the server (Wirework admins only)",
  uses: ["runs", "session"],
  handler:
    ({ runs, session }) =>
    async ({ store }) => {
      const id = store.get("pagination.selected");
      if (typeof id !== "string" || id === "") return;
      if (!session.current().roles.includes("wirework-admin")) {
        throw new Error("DELETE /api/v1/runs answered 403 Forbidden: your session may not delete runs");
      }
      await runs.deleteRun(id);
      store.set("pagination.selected", undefined);
    },
});
