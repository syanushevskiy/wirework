/** The pieces of the page "pagination" — the only place they are named: imports and one list. */
import { definePieces } from "@wirework/engine";
import clearSelectedRun from "./actions/clear-selected-run";
import filtersSyncSuites from "./actions/filters-sync-suites";
import runsDeleteSelected from "./actions/runs-delete-selected";
import runsOpenSelected from "./actions/runs-open-selected";

export default definePieces({
  page: "pagination",
  pieces: [clearSelectedRun, filtersSyncSuites, runsDeleteSelected, runsOpenSelected],
});
