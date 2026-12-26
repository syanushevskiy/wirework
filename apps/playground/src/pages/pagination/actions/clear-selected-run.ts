import { defineAction } from "@app/services";

export default defineAction({
  name: "clear-selected-run",
  description: "Forget the selected run",
  uses: [],
  handler:
    () =>
    ({ store }) =>
      store.set("pagination.selected", undefined),
});
