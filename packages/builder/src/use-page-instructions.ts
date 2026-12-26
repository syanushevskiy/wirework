/**
 * ALL logic of "Export AI instructions" lives here (guidelines: render-only
 * components): the instructions for an AI agent that is to change the page
 * ON SCREEN (doc/ADR/0032-ai-instructions.md) — how a page works, what this
 * application has, and this page's file as it is now — as one text an
 * administrator copies or downloads and hands to an assistant with what
 * they want changed. The text is the engine's `aiInstructions`; nothing
 * here is stored and nothing is written.
 *
 * It carries the SHARED page, exactly as Export does (the same `file`), so
 * it is gated the same way — by `editLock` — and a host offers it to the
 * same people. What the assistant answers comes back through Import, which
 * checks it as a file from somebody else: the instructions are no door in.
 *
 * By default only the widgets the page uses are described in full, the
 * others by name: a text for one page should cost an assistant little.
 * `showAll` describes them all — for a request that adds a widget.
 */
import { useCallback, useMemo, useState } from "react";
import type { PageFile, Recipe } from "@wirework/schema";
import { aiInstructions, type Catalog } from "@wirework/engine";
import type { EditLock } from "./locks";
import type { PageViewChoice } from "./page-views";
import { downloadTextFile } from "./use-page-export";

export interface PageInstructionsInput {
  /**
   * What the application has, read from its registries (the engine's `describeCatalog`) — ASKED FOR when the panel
   * opens, never before: reading every registry is work a page that nobody exports should not do. Keep the
   * function the same between renders (it is a dependency of the text).
   */
  catalog: () => Catalog;
  /** How common changes are made, from the owners of the widgets' contracts. */
  recipes?: readonly Recipe[] | undefined;
  /** The page's file — the one `usePageExport` made, so the instructions and the export never disagree. */
  file: PageFile | undefined;
  /** Why pages cannot be changed right now — then the instructions are not handed out either. */
  editLock: EditLock | undefined;
  /** How the assistant's answer goes back into the application: the words of whoever renders the way in. */
  handBack: string;
  /**
   * The view on screen (`usePageViews`' `shown`): the instructions say which it is, so a request that names no
   * view is about what its author sees — and say so when it is a personal view, which the file does not hold.
   */
  shown?: PageViewChoice | undefined;
  /** How the text reaches the person; the browser's download unless given. */
  save?: ((fileName: string, text: string, type: string) => void) | undefined;
}

/** The panel: the instructions as text, their file's name, and whether every widget is described. */
export interface PageInstructionsPanel {
  fileName: string;
  text: string;
  all: boolean;
}

export function usePageInstructions({
  catalog,
  recipes,
  file,
  editLock,
  handBack,
  shown,
  save = downloadTextFile,
}: PageInstructionsInput) {
  const canExport = editLock === undefined && file !== undefined;
  const [open, setOpen] = useState(false);
  const [all, showAll] = useState(false);

  // Made only while the panel is open: a text of this size is not built for a menu that is never used.
  const panel = useMemo<PageInstructionsPanel | undefined>(
    () =>
      open && file !== undefined
        ? {
            fileName: `${file.page}.ai-instructions.md`,
            text: aiInstructions({
              catalog: catalog(),
              page: file,
              detail: all ? "all" : "page",
              handBack,
              ...(recipes === undefined ? {} : { recipes }),
              ...(shown === undefined ? {} : { onScreen: shown }),
            }),
            all,
          }
        : undefined,
    [open, file, catalog, recipes, all, handBack, shown],
  );
  const openPanel = useCallback(() => {
    if (canExport) setOpen(true);
  }, [canExport]);
  const close = useCallback(() => setOpen(false), []);
  const download = useCallback(() => {
    if (canExport && panel !== undefined) save(panel.fileName, panel.text, "text/markdown");
  }, [canExport, panel, save]);

  return { canExport, editLock, panel, open: openPanel, close, showAll, download };
}

export type PageInstructionsState = ReturnType<typeof usePageInstructions>;
