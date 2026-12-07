/** The pieces of the page "run" — the only place they are named: imports and one list. */
import { definePieces } from "@wirework/engine";
import runLoad from "./actions/run-load";
import runsRetry from "./actions/runs-retry";

export default definePieces({
  page: "run",
  pieces: [runLoad, runsRetry],
});
