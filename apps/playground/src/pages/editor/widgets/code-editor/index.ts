/**
 * The piece: the page's LAZY widget (doc/ADR/0018-lazy-widgets.md) — the
 * code editor's contract, here and in everybody's bundle, with its
 * component behind `load`, in a chunk only the pages that show the editor
 * ask for. The loader goes through the demo's request tracking
 * (`loadedCode`), so a scenario can hold the code back like a server's
 * answer and read what was loaded (`wirework.loaded()`).
 *
 * Nothing here may import the component for a value: one import and the
 * editor is in everybody's download again (scripts/check-bundle.mjs).
 */
import { defineWidgetPiece } from "@wirework/engine";
import { implementContract } from "@wirework/react";
import { loadedCode } from "@app/services";
import { codeEditorContract } from "./contract";

const CODE_EDITOR_TYPE = "demo-code-editor";

export default defineWidgetPiece({
  contract: codeEditorContract,
  definition: implementContract(codeEditorContract, {
    type: CODE_EDITOR_TYPE,
    load: () => loadedCode(CODE_EDITOR_TYPE, () => import("./code-editor")),
    // Ten lines by default: the placeholder holds about that much room, so the page does not jump.
    placeholder: { minHeight: "14rem" },
  }),
});
