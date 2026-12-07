/** The Retry dialog's "Run again": the server queues the run again, then the page loads it anew. */
import { z } from "zod";
import { defineAction } from "@app/services";
import { loadRun, runId } from "../shared/load-run";

export default defineAction({
  name: "runs/retry",
  description:
    "Run the page's run (route.params.runId) again on the server with the reason at run.retry.reason, then load it again",
  uses: ["runs"],
  handler:
    ({ runs }) =>
    async ({ store }) => {
      const id = store.getAs("route.params.runId", runId);
      if (id === undefined) return;
      await runs.retryRun(id, store.getAs("run.retry.reason", z.string()) ?? "");
      await loadRun(runs, store);
    },
});
