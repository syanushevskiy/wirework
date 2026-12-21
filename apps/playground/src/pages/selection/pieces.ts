/**
 * The pieces of the page "selection" — the only place they are named:
 * imports and one list. What the page adds to the TABLE is under
 * `extends.table`, as it is filed under `table/`.
 */
import { definePieces } from "@wirework/engine";
import actOnRow from "./actions/act-on-row";
import actOnSelected from "./actions/act-on-selected";
import remind from "./table/toolbar-items/remind";

export default definePieces({
  page: "selection",
  pieces: [actOnRow, actOnSelected],
  extends: {
    table: [remind],
  },
});
