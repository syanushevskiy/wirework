/**
 * ALL the document's logic (guidelines: render-only components): the text
 * read from its port and parsed into blocks, the sections a reader jumps to,
 * and the two things done with the text as it is — copied, or handed to the
 * browser as a file — each said as an event.
 */
import { useCallback, useMemo, useState } from "react";
import { downloadTextFile } from "@wirework/builder";
import type { Emit, PortDefinition, ReadableStore } from "@wirework/schema";
import { usePort } from "@wirework/react";
import type { documentContract } from "./contract";
import { parseMarkdown, type Block } from "./markdown";

/** A section of the text, for the list above it: a heading of the second level. */
export interface Section {
  id: string;
  title: string;
}

export interface DocumentView {
  text: string;
  /** Nothing to read yet: nothing to save or copy either. */
  empty: boolean;
  blocks: Block[];
  sections: Section[];
  /** How the last Copy went, until the next one: said beside the button. */
  copied: "yes" | "failed" | undefined;
  jump: (id: string) => void;
  copy: () => void;
  download: () => void;
}

/** What the box the text is read in is given as its `ref`: the element a jump scrolls. */
export type BoxRef = (element: HTMLDivElement | null) => void;

/** The sections of a text: what it is divided into under its title. */
const SECTION_LEVEL = 2;

/** The room left over a heading that was jumped to, in pixels: it stands a little under the box's edge. */
const HEADROOM = 12;

export function useDocument(
  store: ReadableStore,
  emit: Emit<(typeof documentContract)["events"]>,
  path: string | undefined,
  port: PortDefinition<string>,
  fileName: string,
): [view: DocumentView, box: BoxRef] {
  // The box the text is read in: the component's element, kept here for the jumps — as state, which React sets
  // through the element's `ref` (a setter is a ref's callback), so nothing of a ref is read while rendering.
  const [shown, box] = useState<HTMLDivElement | null>(null);
  const text = usePort(store, path, port) ?? "";
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  const sections = useMemo(
    () =>
      blocks.flatMap((block) =>
        block.kind === "heading" && block.level === SECTION_LEVEL ? [{ id: block.id, title: block.title }] : [],
      ),
    [blocks],
  );
  const [copied, setCopied] = useState<DocumentView["copied"]>();

  const jump = useCallback(
    (id: string) => {
      // The heading by the id this text gave it — found in THIS document's box, never another's on the page.
      const heading = [...(shown?.querySelectorAll<HTMLElement>("[data-section]") ?? [])].find(
        (candidate) => candidate.getAttribute("data-section") === id,
      );
      if (shown === null || heading === undefined) return;
      // The BOX scrolls to it — never the page: the list of sections and the buttons stay where the reader has them.
      const down = heading.getBoundingClientRect().top - shown.getBoundingClientRect().top - HEADROOM;
      shown.scrollTo({ top: shown.scrollTop + down });
      // And the keyboard's focus goes with the eye: a reader who jumped reads on from the heading, not from the
      // list of sections — without the focus scrolling anything by itself.
      heading.focus({ preventScroll: true });
    },
    [shown],
  );

  const copy = useCallback(() => {
    // A browser may refuse the clipboard (no permission, an insecure page): the button then says so.
    void Promise.resolve()
      .then(() => globalThis.navigator.clipboard.writeText(text))
      .then(
        () => {
          setCopied("yes");
          emit("copied", { characters: text.length });
        },
        () => setCopied("failed"),
      );
  }, [text, emit]);

  const download = useCallback(() => {
    downloadTextFile(fileName, text, "text/markdown");
    emit("downloaded", { fileName });
  }, [fileName, text, emit]);

  return [{ text, empty: text === "", blocks, sections, copied, jump, copy, download }, box];
}
