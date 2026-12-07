/** The pieces of the page "editor" — the only place they are named: imports and one list. */
import { definePieces } from "@wirework/engine";
import codeEditor from "./widgets/code-editor";

export default definePieces({
  page: "editor",
  pieces: [codeEditor],
});
