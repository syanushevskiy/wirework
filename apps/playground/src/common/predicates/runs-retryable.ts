/**
 * A PREDICATE of this application's own (doc/ADR/0008-conditions.md): what
 * no standard check can say — two properties and a rule — as code with a
 * name, which a page's `when` picks like a standard one. The rule is the
 * fake server's: a failed run with an even id would run again.
 */
import { definePredicate } from "@wirework/engine";
import type { Run } from "@wirework/view-data-models-examples";

/** A run record (whatever a page's `when` reads: live data) that failed and has an even id. */
function isRetryable(run: unknown): boolean {
  // The one cast: live data of any shape, every field read is checked before it is trusted.
  const record = run as Partial<Run> | null;
  return record?.status?.state === "Failed" && typeof record.id === "string" && Number(record.id) % 2 === 0;
}

export default definePredicate({
  name: "runs/retryable",
  description: "A failed run the server would accept again (its id is even)",
  phrase: "can be retried",
  test: (run) => isRetryable(run),
});
