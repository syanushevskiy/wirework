/**
 * The page's STRUCTURE as text, in the page's place — render-only (doc/ADR/0033-page-structure-as-text.md): while
 * the open edit shows the text (`usePageStructure`'s `open`) a CodeMirror editor stands where the page is; its
 * buttons — Copy, Edit by drag and drop, and the edit's own Discard and Save — are in the bar's banner above it.
 *
 * The page is its children — with whatever else a host shows only beside the page, such as the form that adds a
 * widget —, and STAYS under the text, unseen: its widgets keep what they loaded, a form what was typed, and nothing
 * is asked for again when the person goes back. It keeps its width too, so a layout that measures itself has nothing
 * to redo.
 */
import { useMemo, type ReactNode } from "react";
import { lazyComponent } from "@wirework/react";
import type { PageStructureState } from "@wirework/builder";
import { textsOf, type CustomizeTextsInput } from "./customize-texts";

const StructureEditor = lazyComponent(() => import("./structure-editor"), {
  name: "structure editor",
  minHeight: "24rem",
});

export interface PageStructureProps {
  structure: PageStructureState;
  /** The words, over the defaults (English) — the ones the bar is given. */
  texts?: CustomizeTextsInput | undefined;
  /** The page, and what stands beside it only while it is seen. */
  children: ReactNode;
}

export function PageStructure({ structure, texts, children }: PageStructureProps) {
  const { labels } = useMemo(() => textsOf(texts), [texts]);
  const { open, text, problem, problemId, change } = structure;
  return (
    <>
      {open ? (
        <section className="ww-structure" aria-label={labels.structure} data-testid="page-structure">
          <StructureEditor
            value={text}
            onChange={change}
            label={labels.structure}
            invalid={problem !== undefined}
            describedBy={problemId}
          />
        </section>
      ) : null}
      <div className={open ? "ww-structure-page" : ""} inert={open} data-testid="page-structure-page">
        {children}
      </div>
    </>
  );
}
