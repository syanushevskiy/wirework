/**
 * Every word the customize bar says (doc/ADR/0026-customization-ux.md) — plain words for what the hooks report as
 * codes, in one place a host translates or rewords. No jargon: a view is "Shared", "Personal" or a role's; edits
 * go to "Only me", "Everyone" or a role; a locked control says why in a sentence.
 */
import type {
  AudienceOption,
  EditLock,
  OverlayLock,
  PageViewChoice,
  PageViewDone,
  PageViewKind,
  StructureProblem,
  ViewProblem,
  ViewsLock,
} from "@wirework/builder";

export interface CustomizeTexts {
  /** A view's kind, as its chip and its group in the list say it; `{role}` is filled in. */
  kinds: Record<PageViewKind, string>;
  /** The caption of each group of the view list. */
  groups: Record<PageViewKind, string>;
  /** Who the page is customized for; `{role}` is filled in. */
  audiences: Record<AudienceOption["kind"], string>;
  /** One line under each audience in its list: what choosing it means. */
  audienceHints: Record<AudienceOption["kind"], string>;
  /** Why a control is locked, by reason. */
  editLocks: Record<EditLock, string>;
  overlayLocks: Record<OverlayLock, string>;
  viewsLocks: Record<ViewsLock, string>;
  /** Why a submit was refused; `{name}`, `{page}`, `{detail}` and `{containers}` are filled in. */
  problems: Record<ViewProblem["kind"], string>;
  /** Why the page cannot take its structure as the text says it; `{detail}`, `{engine}` and `{cell}` are filled in. */
  structureProblems: Record<StructureProblem["kind"], string>;
  /** Why the shown view cannot be renamed or deleted though the user may edit: it is not the audience's own. */
  notOwnView: string;
  /** What was just done, said for a moment; `{name}` is filled in. */
  done: Record<PageViewDone["kind"], string>;
  copied: string;
  /** What each dialog says it is for. */
  notes: { share: string; importView: string; exportPage: string; importPage: string; instructions: string };
  /** The "add a role" field in the audience list. */
  addRole: string;
  /** Every other word on the bar, in its dialogs and in its questions; `{…}` slots are filled in. */
  labels: {
    view: string;
    chooseView: string;
    /** The three dots beside the view — its name for a screen reader; no word is shown. */
    viewActions: string;
    /** The submenu of what is done with the page itself. */
    admin: string;
    /** "Customizing for" — or, for somebody who may not edit, "Showing as": they only look. */
    audience: string;
    audienceViewOnly: string;
    layout: string;
    chooseLayout: string;
    engineTip: string;
    edit: string;
    pageActions: string;
    saveAs: string;
    rename: string;
    share: string;
    importView: string;
    deleteView: string;
    exportPage: string;
    importPage: string;
    /** The instructions for an AI agent: the menu's line, the dialog's title, its text's name, its one choice. */
    exportInstructions: string;
    instructionsTitle: string;
    instructionsText: string;
    instructionsAll: string;
    /** The banner: "Editing “{view}”", "Seen by {audience}", a copy's note, the counts, its buttons. */
    banner: string;
    editingView: string;
    editingLayout: string;
    seenBy: string;
    makesCopy: string;
    /** The page's structure as text: its name, the banner's ways to it (`showStructure`) and from it to the page to drag in (`goBack`), and the question before a text with a problem is dropped. */
    structure: string;
    showStructure: string;
    goBack: string;
    dropTextTitle: string;
    dropTextOk: string;
    noChanges: string;
    unsaved: string;
    unsavedMany: string;
    discard: string;
    done: string;
    saveChanges: string;
    /** The questions asked before anything is lost. */
    discardTitle: string;
    discardTitleMany: string;
    discardText: string;
    discardOk: string;
    keepEditing: string;
    deleteTitle: string;
    deleteText: string;
    deleteTextUnsaved: string;
    deleteTextUnsavedMany: string;
    /** The name of the bar itself, for a screen reader. */
    section: string;
    deleteOk: string;
    keepIt: string;
    copyFailed: string;
    readFailed: string;
    /** The dialogs. */
    saveAsTitle: string;
    renameTitle: string;
    importViewTitle: string;
    shareTitle: string;
    saveView: string;
    renameView: string;
    importViewButton: string;
    doneButton: string;
    cancel: string;
    close: string;
    copy: string;
    download: string;
    name: string;
    nameOptional: string;
    savedFor: string;
    pasteText: string;
    viewAsFile: string;
    dropView: string;
    exportTitle: string;
    exportFile: string;
    downloadFile: string;
    importTitle: string;
    dropPage: string;
    replacePage: string;
    summary: string;
    none: string;
  };
}

/**
 * What the instructions for an AI agent say of how its answer goes back into the application, and in what form it
 * is wanted — Markdown, written INTO the instructions: a host gives it to `usePageInstructions` as `handBack`. It
 * is here because it names this bar's own menu; it is no text of the bar's (the bar never shows it), so a host
 * with a menu worded otherwise writes its own.
 */
export const AI_HAND_BACK =
  'Answer with the WHOLE page file, changed and complete, in one `json` code block a program can read — never a fragment, never "the rest is unchanged" — and, outside the block, a line or two on what you changed and anything the request needs that the catalog does not have. An administrator of the application brings the file back under **⋯ → Admin → Import full page…**. It then REPLACES the shared page — every view, what every role sees, the widgets — after the application has checked it: a file that would not work is refused, with the reason. People\'s personal views are kept.';

export const DEFAULT_CUSTOMIZE_TEXTS: CustomizeTexts = {
  kinds: { base: "Shared", role: "Role: {role}", user: "Personal" },
  groups: { base: "Shared views", role: "Role views", user: "Your views" },
  audiences: { me: "Only me", everyone: "Everyone", role: "Role: {role}" },
  audienceHints: {
    me: "Your own layout — nobody else sees it",
    everyone: "The shared page everybody starts from",
    role: "Everybody who has the role {role}",
  },
  editLocks: {
    permission: "Your permissions do not include editing pages",
    loading: "Whether you may edit pages is not known yet",
    "newer-data": "Saved by a newer version of the application — it is kept as it is and cannot be changed here",
  },
  overlayLocks: { "no-widgets": "Add a widget first — there is nothing to personalize yet" },
  viewsLocks: {
    "overlay-off":
      "You are customizing for everyone, so the page shows its default view. Choose “Only me” or a role to pick a view.",
    "no-page": "This page has no views",
  },
  problems: {
    "empty-name": "Give the view a name",
    "dotted-name": "A view's name cannot contain a dot",
    "name-taken": 'There is already a view named "{name}"',
    "not-a-view": "This is not a Wirework page view: {detail}",
    "other-page": 'This view is for the page "{page}"',
    "invalid-template": "The layout cannot be used here: {detail}",
    "not-a-layout": "This file holds more than a layout, so it is not imported: {detail}",
    "inner-layouts":
      "This view has its own layouts inside {containers}, and a view made for everyone cannot keep them. Choose “Only me” or a role under Customizing for, then import it.",
    permission: "Your permissions do not include editing pages",
    "no-view": "There is no view on screen to use",
  },
  structureProblems: {
    "not-json": "The text is not valid JSON: {detail}",
    "invalid-layout": "The layout cannot be used here: {detail}",
    "unknown-key":
      "This layout has no place for “{key}”, so it would be lost. Check how it is written, or take it out.",
    "page-changed":
      "The page was changed since you began this text, and saving it would undo that. Copy what you need, then switch to drag and drop and back to the text.",
    "other-engine": "The page's layout engine cannot be changed here: keep “engine” as {engine}",
    "broken-cell": "The cell “{cell}” would not work: {detail}",
    "foreign-cell":
      "The cell “{cell}” is not one of this page's. Your own view can move, resize and leave out what the page has; it cannot add a cell, or change one's id, widget or template.",
  },
  notOwnView: "Only views made for this audience can be renamed or deleted — save a copy to change this one",
  done: {
    "save-as": "Saved the view “{name}”",
    rename: "Renamed the view to “{name}”",
    import: "Imported the view “{name}”",
    delete: "Deleted the view “{name}”",
  },
  copied: "Copied to the clipboard",
  notes: {
    share:
      "Anyone who opens this page can import this file under ⋯ → Import a view… It holds the layout — the page's and the ones inside its cards and tabs — and none of your other settings.",
    importView: "Drop a view file shared from this page, or paste its text. It becomes a new view for this audience.",
    exportPage:
      "The whole shared page as one file — its views, what every role sees and the widgets inside its cards. Hand it to a developer to put in the application's source. Personal views are not in it.",
    importPage:
      "Drop a page file exported from this page, or paste its text. It REPLACES the whole shared page — its views, what every role sees and its widgets. Personal views are kept.",
    instructions:
      "Give this text to an AI assistant, with what you want changed on this page. It says how a page works, what this application has, and holds this page as it is now. The assistant answers with a page file: bring it back under ⋯ → Admin → Import full page…, which checks it before anything changes.",
  },
  addRole: "Add a role…",
  labels: {
    view: "View",
    chooseView: "Choose a view…",
    viewActions: "More actions",
    admin: "Admin",
    audience: "Customizing for",
    audienceViewOnly: "Showing as",
    layout: "Layout",
    chooseLayout: "Choose a layout…",
    engineTip: "The page's layout engine",
    edit: "Edit layout",
    pageActions: "Page actions",
    saveAs: "Save as a new view…",
    rename: "Rename…",
    share: "Share as a file…",
    importView: "Import a view…",
    deleteView: "Delete view…",
    exportPage: "Export full page…",
    importPage: "Import full page…",
    exportInstructions: "Export AI instructions…",
    instructionsTitle: "Instructions for an AI assistant",
    instructionsText: "The instructions",
    instructionsAll: "Describe every widget of the application, not only the ones on this page",
    banner: "Editing the layout",
    editingView: "Editing “{view}”",
    editingLayout: "Editing the layout",
    seenBy: "seen by {audience}",
    makesCopy: "Saving keeps your changes as a new view of its own",
    structure: "The page's structure",
    showStructure: "Edit as text",
    goBack: "Edit by drag and drop",
    dropTextTitle: "Discard what you changed in the text?",
    dropTextOk: "Discard the text",
    noChanges: "No changes yet",
    unsaved: "{count} unsaved change",
    unsavedMany: "{count} unsaved changes",
    discard: "Discard",
    done: "Done",
    saveChanges: "Save changes",
    discardTitle: "Discard {count} unsaved change?",
    discardTitleMany: "Discard {count} unsaved changes?",
    discardText: "You are editing the layout. Save it first to keep what you changed.",
    discardOk: "Discard changes",
    keepEditing: "Keep editing",
    deleteTitle: "Delete the view “{name}”?",
    deleteText: "The page goes back to its default view. This cannot be undone.",
    deleteTextUnsaved:
      "The page goes back to its default view, and the {count} unsaved change of your open edit is discarded. This cannot be undone.",
    deleteTextUnsavedMany:
      "The page goes back to its default view, and the {count} unsaved changes of your open edit are discarded. This cannot be undone.",
    section: "Customize this page",
    deleteOk: "Delete view",
    keepIt: "Keep it",
    copyFailed: "The browser did not let the page copy — select the text and copy it",
    readFailed: "The file could not be read — paste its text instead",
    saveAsTitle: "Save as a new view",
    renameTitle: "Rename the view",
    importViewTitle: "Import a view",
    shareTitle: "Share “{name}”",
    saveView: "Save view",
    renameView: "Rename",
    importViewButton: "Import view",
    doneButton: "Done",
    cancel: "Cancel",
    close: "Close",
    copy: "Copy",
    download: "Download",
    name: "Name",
    nameOptional: "Name (optional — the file's own by default)",
    savedFor: "Saved for: {audience}",
    pasteText: "…or paste the file's text",
    viewAsFile: "The view as a file",
    dropView: "Drop a view file here, or click to choose one",
    exportTitle: "Export the page",
    exportFile: "The page file",
    downloadFile: "Download {file}",
    importTitle: "Import a page file",
    dropPage: "Drop a page file here, or click to choose one",
    replacePage: "Replace the shared page",
    summary: "Views: {views} · roles: {roles} · widget templates: {widgets}",
    none: "none",
  },
};

/** What a host may give: any of the texts, and any of the labels one by one. */
export type CustomizeTextsInput = Partial<Omit<CustomizeTexts, "labels">> & {
  labels?: Partial<CustomizeTexts["labels"]>;
};

/** The texts, with a host's own laid over the defaults — the labels one by one. */
export const textsOf = (own: CustomizeTextsInput | undefined): CustomizeTexts => ({
  ...DEFAULT_CUSTOMIZE_TEXTS,
  ...own,
  labels: { ...DEFAULT_CUSTOMIZE_TEXTS.labels, ...own?.labels },
});

/** A count's words: "1 unsaved change", "3 unsaved changes". */
export const counted = (count: number, one: string, many: string): string =>
  filled(count === 1 ? one : many, { count: String(count) });

/** The words for a view's kind: "Role: admin" for a role's. */
export const kindText = (view: PageViewChoice, texts: CustomizeTexts): string =>
  texts.kinds[view.kind].replace("{role}", view.kind === "role" ? view.role : "");

/** The words for an audience. */
export const audienceText = (option: AudienceOption, texts: CustomizeTexts): string =>
  texts.audiences[option.kind].replace("{role}", option.role ?? "");

export const audienceHintText = (option: AudienceOption, texts: CustomizeTexts): string =>
  texts.audienceHints[option.kind].replace("{role}", option.role ?? "");

/** A text with its `{fact}` slots filled from the facts given. */
export const filled = (text: string, facts: Record<string, string>): string =>
  text.replace(/\{(\w+)\}/g, (slot, key: string) => facts[key] ?? slot);

/** A problem's fact as words: a word as it is, a list of them with commas between — nothing else is said. */
const factText = (fact: unknown): string | undefined =>
  typeof fact === "string" ? fact : Array.isArray(fact) ? fact.join(", ") : undefined;

/** A problem's own facts filled into its words. */
function problemWords(words: string, problem: ViewProblem | StructureProblem): string {
  const facts: Record<string, string> = Object.fromEntries(
    Object.entries(problem).flatMap(([name, fact]: [string, unknown]) => {
      const text = name === "kind" ? undefined : factText(fact);
      return text === undefined ? [] : [[name, text]];
    }),
  );
  return filled(words, facts);
}

/** The words for a refusal. */
export const viewProblemText = (problem: ViewProblem, texts: CustomizeTexts): string =>
  problemWords(texts.problems[problem.kind], problem);

/** The words for a structure the page cannot take. */
export const structureProblemText = (problem: StructureProblem, texts: CustomizeTexts): string =>
  problemWords(texts.structureProblems[problem.kind], problem);
