/**
 * The structure's text editor — the module `PageStructure` loads when the text is first shown
 * (doc/ADR/0033-page-structure-as-text.md): CodeMirror travels in a chunk of its own, so a page nobody customizes
 * costs nothing more (doc/ADR/0018-lazy-widgets.md). Render-only: logic in use-code-mirror.
 */
import { useCodeMirror, type CodeMirrorInput } from "./use-code-mirror";

/** Found in this chunk and in no other: what the bundle check looks for (scripts/check-bundle.mjs). */
const CHUNK_MARK = "ww-structure-editor-chunk";

export default function StructureEditor(props: CodeMirrorInput) {
  const parent = useCodeMirror(props);
  return <div ref={parent} className="ww-structure-editor" data-chunk={CHUNK_MARK} />;
}
