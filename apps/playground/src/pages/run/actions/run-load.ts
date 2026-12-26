/** What the page's own `load` reaction calls (viewModel.json, `on.load`) — nothing in the host starts it. */
import { defineAction } from "@app/services";
import { loadRun } from "../shared/load-run";

export default defineAction({
  name: "run/load",
  description: "Request the run named by the address (route.params.runId) into run.data — for the page's load reaction",
  uses: ["runs"],
  handler:
    ({ runs }) =>
    ({ store }) =>
      loadRun(runs, store),
});
