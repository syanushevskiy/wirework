/** The pieces of the page "settings" — the only place they are named: imports and one list. */
import { definePieces } from "@wirework/engine";
import settingsResetAll from "./actions/settings-reset-all";

export default definePieces({
  page: "settings",
  pieces: [settingsResetAll],
});
