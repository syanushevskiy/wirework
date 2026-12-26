/**
 * Why a control is not offered right now — as a FACT, never a sentence.
 * The headless hooks report a reason code; the UI says it in its own words
 * (@wirework/antd-builder ships English defaults a host can replace), so
 * no user-facing text lives in this package.
 */

/** Why the builder's Add is locked: the user may not change pages, a page edit is open, or a user's own view is shown. (For a ROLE, Add places the widget in the role's own view — doc/ADR/0012-roles.md.) */
export type AddLock = "permission" | "editing" | "user-view";

/**
 * Why the page cannot be edited: the user may not, whether they may is not
 * known yet, or what is stored was saved by a version this one cannot read
 * — and must not write over (doc/ADR/0017-versioning-and-upgrades.md).
 */
export type EditLock = "permission" | "loading" | "newer-data";

/**
 * Why the layout engine can no longer be chosen: widgets are placed (there
 * is no conversion between engines), the page has no template to choose
 * for, or the page's engine is configuration rather than a builder's choice.
 */
export type EngineLock = "widgets-placed" | "no-template" | "configured";

/** Why the user overlay cannot be turned on: there is nothing to personalise yet. */
export type OverlayLock = "no-widgets";

/**
 * Why a page view cannot be chosen: the choice lives in the user overlay,
 * which is off (the page shows its default), or the page has no templates.
 */
export type ViewsLock = "overlay-off" | "no-page";

/**
 * Why a page view could not be made, renamed or imported — a code the UI
 * says in words (doc/ADR/0006-page-views.md).
 */
export type ViewProblem =
  | { kind: "empty-name" }
  | { kind: "dotted-name" }
  /** A view of either kind already has the name: a user view would shadow a prebuilt one, or the other way round. */
  | { kind: "name-taken"; name: string }
  /** The text is not a Wirework page-view file: unparsable, another kind or version, a field missing. */
  | { kind: "not-a-view"; detail: string }
  | { kind: "other-page"; page: string }
  /** The registered layout engine refuses the template — the page's, or one inside a container —, or there is no engine of that name. */
  | { kind: "invalid-template"; detail: string }
  /** The file's `cells` hold more than a view does: a widget template chosen, or a setting that is no layout inside a container — the first, at its place. */
  | { kind: "not-a-layout"; detail: string }
  /** The file holds layouts inside these containers, and a view of the SHARED page holds none of its own: they would be lost. */
  | { kind: "inner-layouts"; containers: string[] }
  | { kind: "permission" }
  /** Nothing is shown to copy or share (the page did not resolve). */
  | { kind: "no-view" };

/**
 * Why a layout edited AS TEXT cannot be taken (doc/ADR/0033-page-structure-as-text.md) — a code the UI says in
 * words; while there is one, nothing of the text is saved.
 */
export type StructureProblem =
  /** The text is no JSON; the parser's own words say where. */
  | { kind: "not-json"; detail: string }
  /** The layout engine refuses it, or finds fault with it that it did not find with the page as it is. */
  | { kind: "invalid-layout"; detail: string }
  /** It says something the layout has no place for — a word misspelled: saved, it would be lost. */
  | { kind: "unknown-key"; key: string }
  /** The page is another one than the text was begun on: saved, it would undo what was changed there meanwhile. */
  | { kind: "page-changed" }
  /** It names another layout engine: there is no conversion between engines. */
  | { kind: "other-engine"; engine: string }
  /** A cell would show a problem in place of its widget — and did not before. */
  | { kind: "broken-cell"; cell: string; detail: string }
  /** In a user's OWN view: a cell this layout does not have, or not under this id (doc/ADR/0019-security.md, finding 1). */
  | { kind: "foreign-cell"; cell: string };
