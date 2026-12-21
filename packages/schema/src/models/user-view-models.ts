/**
 * User View Model layer — user defaults and customisation applied ON TOP of
 * the View Models:
 *  - which page template ("view") the user selected,
 *  - the user's OWN page templates (e.g. "my-own": a copied and edited
 *    layout), selectable via `view` exactly like base templates,
 *  - per-CELL widget customisation: selected widget template and settings
 *    overrides per template (keyed by cell id — two cells of the same
 *    widget type are customised independently),
 *  - the same per cell FOR ONE VIEW (`viewCells`): what only that view
 *    shows — the layouts inside its containers (doc/ADR/0006-page-views.md).
 *
 * Fallback chain: user-selected template ->
 * cell/default template -> boot-validation error. A user override referencing
 * a missing template falls back and is reported, never silently dropped.
 */
import { z } from "zod";
import { RESERVED_VIEW_MODEL_KEYS } from "../contracts/settings";
import { pageViewModelSchema } from "./page-template";
import { formatStampSchema } from "./versions";

/**
 * One template's settings overrides. SETTINGS only: `inputs`, `on` and
 * `when` are the page's wiring, and a user's view must not be able to
 * rebind a widget, call an action, write a data path the page never
 * declared, or show what the page hides.
 */
const userSettingsSchema = z
  .record(z.string(), z.unknown())
  .refine((settings) => Object.keys(settings).every((key) => !RESERVED_VIEW_MODEL_KEYS.has(key)), {
    message: `user settings may not contain ${[...RESERVED_VIEW_MODEL_KEYS].join(", ")} (bindings belong to the page)`,
  });

/**
 * User's customisation of a single widget instance (cell) on a page.
 * STRICT, like every schema of this model: a misspelt key is a mistake the
 * boot validation must report, never a key silently dropped.
 */
export const widgetUserViewModelSchema = z
  .object({
    /** Selected view-model template for the widget (optional). */
    view: z.string().min(1).optional(),
    /** Per-template settings overrides, keyed by template name. */
    settings: z.record(z.string(), userSettingsSchema).optional(),
  })
  .strict();
export type WidgetUserViewModel = z.infer<typeof widgetUserViewModelSchema>;

/**
 * Cell customisations by cell key: a page's `cells`, what one view holds
 * for itself (`viewCells.<view>`), and the `cells` a view file carries
 * (doc/ADR/0006-page-views.md, "The file").
 */
export const userCellsSchema = z.record(z.string(), widgetUserViewModelSchema);

/** User's customisation of a single page. */
export const pageUserViewModelSchema = z
  .object({
    /** Selected page layout template — base or user-owned. */
    view: z.string().min(1).optional(),
    /** User-owned page templates, layered over the base ones by name. */
    templates: z.record(z.string(), pageViewModelSchema).optional(),
    /** Widget customisations keyed by CELL id. */
    cells: userCellsSchema.optional(),
    /**
     * Widget customisations that belong to ONE VIEW of the page, by view
     * name then cell id — read on top of `cells` while that view shows. A
     * view's own layout INSIDE a container lives here (the container's
     * setting that holds it), so another view shows the container as it was.
     */
    viewCells: z.record(z.string(), userCellsSchema).optional(),
  })
  .strict();
export type PageUserViewModel = z.infer<typeof pageUserViewModelSchema>;

/**
 * Root user view model. `versions` is the format stamp of the document as
 * it is STORED (doc/ADR/0017-versioning-and-upgrades.md) — a user's overlay
 * was written on another day than the shared page, so it carries its own; a
 * role's entry (the same shape, inside the view models) has none of its own
 * and is read by the view models' stamp.
 */
export const userViewModelsSchema = z
  .object({
    versions: formatStampSchema.optional(),
    pages: z.record(z.string(), pageUserViewModelSchema).optional(),
  })
  .strict();
export type UserViewModels = z.infer<typeof userViewModelsSchema>;
