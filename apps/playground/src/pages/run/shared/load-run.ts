/**
 * Loading ONE run — what two of the page's actions share (`run/load`,
 * `runs/retry`): plain functions, no piece. The id comes from the router,
 * which the host put at route.params.runId; the run's PIPELINE position is
 * derived here for the steps widget (widgets and reactions never compute;
 * actions do). Results travel through the store, one visible step at a
 * time: `run.loading` while the request is in flight, then the answer.
 */
import { z } from "zod";
import type { Store } from "@wirework/schema";
import { errorText } from "@wirework/engine";
import type { Run } from "@wirework/view-data-models-examples";
import type { Services } from "@app/services";

export const runId = z.string().min(1);

/** Where a run stands in its pipeline — the steps widget's `current` key and `failed` flag, from the run's state. */
export function pipelineOf(run: Run): { step: "queued" | "running" | "finished"; failed: boolean } {
  const { state } = run.status;
  return {
    step: state === "Queued" ? "queued" : state === "Running" ? "running" : "finished",
    failed: state === "Failed",
  };
}

/**
 * Only the newest request of a STORE may write: a slow answer must never
 * overwrite a newer one. Per store, because every page visit has its own.
 */
const latest = new WeakMap<Store, number>();
function begin(store: Store): () => boolean {
  const request = (latest.get(store) ?? 0) + 1;
  latest.set(store, request);
  return () => request === latest.get(store);
}

export async function loadRun(runs: Services["runs"], store: Store): Promise<void> {
  const isLatest = begin(store);
  const id = store.getAs("route.params.runId", runId);
  if (id === undefined) {
    store.set("run.error", "This page needs a run id in its address: /demo/runs/<id>");
    return;
  }
  store.set("run.loading", true);
  try {
    const run = await runs.fetchRun(id);
    if (!isLatest()) return;
    if (run === undefined) {
      store.set("run.error", `There is no run ${id}`);
    } else {
      store.set("run.data", run);
      store.set("run.pipeline", pipelineOf(run));
    }
  } catch (error) {
    // A failed request is an answer too: the page says so instead of loading forever.
    if (isLatest()) store.set("run.error", errorText(error));
  } finally {
    if (isLatest()) store.set("run.loading", false);
  }
}
