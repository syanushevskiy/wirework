import { defineAction } from "@app/services";

export default defineAction({
  name: "reset-counter",
  description: "Set demo.counter back to 0",
  uses: [],
  handler:
    () =>
    ({ store }) =>
      store.set("demo.counter", 0),
});
