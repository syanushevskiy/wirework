import { defineAction } from "@app/services";

export default defineAction({
  name: "log-event",
  description: "console.log the event (debugging)",
  uses: [],
  handler:
    () =>
    ({ event, args }) =>
      console.log("[action log-event]", event, args),
});
