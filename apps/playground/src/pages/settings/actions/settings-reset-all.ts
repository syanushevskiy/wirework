/** The admin's Danger zone (doc/ADR/0012-roles.md): the settings back to what the application starts with. */
import { demoAppState } from "@wirework/view-data-models-examples";
import { defineAction } from "@app/services";

export default defineAction({
  name: "settings/reset-all",
  description: "Put every setting back to its default",
  uses: [],
  handler:
    () =>
    ({ store }) =>
      store.set("app.settings", demoAppState.app.settings),
});
