/** The pieces of the page "ai" — the only place they are named: imports and one list. */
import { definePieces } from "@wirework/engine";
import describe from "./actions/describe";
import download from "./actions/download";
import documentReader from "./widgets/document";

export default definePieces({
  page: "ai",
  pieces: [describe, download, documentReader],
});
