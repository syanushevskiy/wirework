/**
 * ALL logic of the page's structure as text lives here (guidelines: render-only components): "Edit layout" opens the
 * edit session on the shown layout's JSON (doc/ADR/0033-page-structure-as-text.md), a text to read, to copy and to
 * change; going back shows the page itself, with what was changed in the text among the session's changes.
 *
 * The text belongs to the SESSION of `usePageEditing`, which stays the one place edits are kept: a text changed is
 * one unsaved change more, Save commits it with the others, and the end of the session — however it ends — is the
 * end of the text. Until somebody changes it, it follows the page. A text the page cannot take has a `problem`:
 * then nothing is saved, and it is dropped only by who was asked.
 */
import { useCallback, useId, useMemo, useState } from "react";
import type { SaveOutcome, usePageEditing } from "./use-page-editing";

/** The edit session the text is of: what `usePageEditing` returns. */
export type StructureSession = Pick<
  ReturnType<typeof usePageEditing>,
  | "editing"
  | "pendingChanges"
  | "startEditing"
  | "save"
  | "clearCell"
  | "shownTrees"
  | "layoutText"
  | "readLayout"
  | "changeWhole"
  | "saveWith"
>;

/** What Save did — or `invalid`: the text has a problem, nothing was written and the session is still open. */
export type StructureSaveOutcome = SaveOutcome | "invalid";

export function usePageStructure({
  editing,
  pendingChanges,
  startEditing,
  save: saveSession,
  clearCell,
  shownTrees,
  layoutText,
  readLayout,
  changeWhole,
  saveWith,
}: StructureSession) {
  /** Whether the open session shows the text; the page itself otherwise. */
  const [wanted, setWanted] = useState(false);
  /** The text as changed; undefined while it is the page's own. */
  const [draft, setDraft] = useState<string | undefined>(undefined);
  // The session ended — saved, discarded, or because another view was chosen: the text went with it.
  if (!editing && (wanted || draft !== undefined)) {
    setWanted(false);
    setDraft(undefined);
  }

  const problemId = useId();
  const open = editing && wanted && layoutText !== undefined;
  const reading = useMemo(
    () => (open && draft !== undefined ? readLayout(draft) : undefined),
    [open, draft, readLayout],
  );
  const problem = reading?.problem;
  const op = reading === undefined || reading.problem !== undefined || reading.same ? undefined : reading.op;

  /** "Edit layout": the session opens on the text. */
  const edit = useCallback(() => {
    startEditing();
    setWanted(true);
  }, [startEditing]);
  /** From the page back to its text, within the session. */
  const show = useCallback(() => {
    clearCell();
    setWanted(true);
  }, [clearCell]);
  const change = useCallback((text: string) => setDraft(text === layoutText ? undefined : text), [layoutText]);
  /** To the page itself: what the text changed is a change of the session. A text with a problem is dropped — ask first. */
  const goBack = useCallback(() => {
    if (op !== undefined) changeWhole(op);
    setDraft(undefined);
    setWanted(false);
  }, [op, changeWhole]);
  const save = useCallback((): StructureSaveOutcome => {
    if (problem !== undefined) return "invalid";
    return op === undefined ? saveSession() : saveWith(op);
  }, [problem, op, saveSession, saveWith]);

  return {
    /** The text is what the open session shows, in the page's place. */
    open,
    text: draft ?? layoutText ?? "",
    /** Why the page cannot take the text as it is. */
    problem,
    /** The id of the element that says it: the bar's words, the editor's description. */
    problemId,
    /** The session's unsaved changes, the text's among them. */
    pendingChanges: pendingChanges + (op === undefined && problem === undefined ? 0 : 1),
    /** The trees with the text's change in them: what a copy of the shown view is made of (usePageViews' `shownTrees`). */
    shownTrees: useMemo(() => (op === undefined ? shownTrees : op(shownTrees)), [op, shownTrees]),
    edit,
    show,
    change,
    goBack,
    save,
  };
}

export type PageStructureState = ReturnType<typeof usePageStructure>;
