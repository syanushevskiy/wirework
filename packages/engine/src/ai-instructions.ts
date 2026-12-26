/**
 * INSTRUCTIONS FOR AN AI AGENT that changes a page
 * (doc/ADR/0032-ai-instructions.md), as one Markdown text: how a page works
 * and the rules an author keeps (ai-guide.ts), how the answer goes back, the
 * recipes of the widgets' owners, the CATALOG of what this application has
 * (catalog.ts) — and, when the instructions are for one page, that page's
 * file.
 *
 * One rule decides what is written by hand and what is not: whatever an
 * author must get EXACTLY right — a name, a setting, a port, an event's
 * field — comes from the catalog, which is read from the registries; prose
 * says only how the parts fit, which no registry states. So the text cannot
 * promise a setting the application does not have.
 *
 * Pure: the same input gives the same text — a script writes it at build
 * time, a builder shows it for the page on screen, a server answers with it.
 */
import type { PageFile, Recipe } from "@wirework/schema";
import { GUIDE, PAGE_IS_DATA } from "./ai-guide";
import type { Catalog, CatalogAction, CatalogEvent, CatalogExtension, CatalogField, CatalogWidget } from "./catalog";

export interface AiInstructionsInput {
  catalog: Catalog;
  /** How common changes are made, from the owners of the widgets' contracts. */
  recipes?: readonly Recipe[];
  /**
   * The page the instructions are for. With one, only the widgets it uses
   * are described in full — the others are listed by name — unless `detail`
   * says all. `none` leaves the catalog out: the guide, the recipes and
   * nothing to look a name up in — for a reader that asks for names one by
   * one (a server's tools).
   */
  page?: PageFile;
  detail?: "page" | "all" | "none";
  /**
   * The view whoever asks is LOOKING AT, when the caller knows it (a builder does): one everybody may see, a
   * role's own, or the person's own — which no page file holds. A request that names no view is about it.
   */
  onScreen?: ViewOnScreen;
  /**
   * How the changed JSON goes back into the application, and in what form the answer is wanted: the caller's words
   * (a builder's menu, a folder of the source). The guide says nothing of it.
   */
  handBack?: string;
}

export type ViewOnScreen =
  { name: string; kind: "base" } | { name: string; kind: "role"; role: string } | { name: string; kind: "user" };

/** Where the view on screen is in the file — or that it is not in it. */
function onScreenText(shown: ViewOnScreen): string {
  if (shown.kind === "user") {
    return `Whoever asks is looking at a PERSONAL view of their own (${code(shown.name)}), which is not in this file: nothing you change here changes it. Change the views the request means, and say in your answer that they see the change once they choose one of those views.`;
  }
  const where =
    shown.kind === "role"
      ? `the role ${code(shown.role)}'s own (${code(`roles.${shown.role}.templates.${shown.name}`)})`
      : `one everybody may see (${code(`templates.${shown.name}`)})`;
  return `Whoever asks is looking at the view ${code(shown.name)} — ${where}. A request that names no view is about THIS view first: change it, and say which other views you changed or left.`;
}

/** Every widget type a page file names, in its views and inside its containers. */
export function widgetTypesIn(value: unknown): string[] {
  const found = new Set<string>();
  const visit = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(visit);
    if (node === null || typeof node !== "object") return;
    const { widget, id } = node as { widget?: unknown; id?: unknown };
    // A cell: an object that names its widget and has an id.
    if (typeof widget === "string" && typeof id === "string") found.add(widget);
    Object.values(node).forEach(visit);
  };
  visit(value);
  return [...found].sort();
}

const code = (text: string): string => `\`${text}\``;
const json = (value: unknown): string => JSON.stringify(value);
const block = (value: unknown): string => ["```json", JSON.stringify(value, null, 2), "```"].join("\n");

/** Blocks of text with a blank line between; a part there is nothing to say of is left out. */
const sections = (...parts: (string | undefined)[]): string => parts.filter((part) => part !== undefined).join("\n\n");

/** A caption over a list — nothing when the list is empty. */
const listed = (caption: string, lines: string[]): string | undefined =>
  lines.length === 0 ? undefined : [caption, "", ...lines].join("\n");

/** " — its description", or nothing. */
const described = (description: string | undefined): string => (description === undefined ? "" : ` — ${description}`);

/** What a setting takes, in words. */
function takes({ kind, options, itemFields }: CatalogField): string {
  if (kind === "select") return `one of ${(options ?? []).map((option) => json(option)).join(" | ")}`;
  if (kind === "boolean") return "true or false";
  if (kind === "items") return `a list of { ${["key", "label", ...(itemFields ?? [])].join(", ")} }`;
  return kind === "json" ? "JSON" : kind;
}

function fieldLine(field: CatalogField): string {
  const facts = [
    takes(field),
    field.required ? "REQUIRED" : undefined,
    field.defaultValue === undefined ? undefined : `default ${json(field.defaultValue)}`,
  ].filter((fact) => fact !== undefined);
  return `- ${code(field.name)} — ${facts.join(", ")}${described(field.description)}`;
}

function eventLine({ name, payload, primary, writesBack, required, description }: CatalogEvent): string {
  const facts = [
    payload.length === 0 ? "no payload" : `payload { ${payload.join(", ")} }`,
    primary === undefined ? undefined : `main field ${code(primary)}`,
    writesBack === undefined ? undefined : `written back to the input ${code(writesBack)} by itself when that is bound`,
    required ? "REQUIRED: the page must react to it" : undefined,
  ].filter((fact) => fact !== undefined);
  return `- ${code(name)} — ${facts.join("; ")}${described(description)}`;
}

/** " (for the page X)" for what is one page's own, nothing for what is everybody's. */
const scoped = (scope: string | undefined): string => (scope === undefined ? "" : ` (for ${scope})`);

function widgetSection(widget: CatalogWidget): string {
  return sections(
    `### ${code(widget.type)}${widget.kind === undefined ? "" : ` — kind ${code(widget.kind)}`}`,
    `${widget.description ?? ""}${scoped(widget.scope)}`.trim() || undefined,
    widget.contains.length === 0
      ? undefined
      : `A CONTAINER: ${widget.contains.map(code).join(", ")} hold${widget.contains.length === 1 ? "s" : ""} a layout, and its templates are nested in its cell.`,
    listed(
      "**Inputs** (under `inputs`, each a store path):",
      widget.inputs.map(
        (port) => `- ${code(port.name)}${port.required ? " — REQUIRED" : ""}${described(port.description)}`,
      ),
    ),
    listed("**Events** (under `on`, each a list of reactions):", widget.events.map(eventLine)),
    listed("**Settings** (the template's other keys):", widget.settings.map(fieldLine)),
    widget.example === undefined ? undefined : sections("**A template that works:**", block(widget.example)),
  );
}

/** An action's line, and under it the parameters its `with` may hold. */
const actionLines = (action: CatalogAction): string =>
  [
    `- ${code(action.name)}${described(action.description)}${scoped(action.scope)}`,
    ...action.params.map((param) => `  ${fieldLine(param)}`),
  ].join("\n");

/** The names one extension point takes: the standard ones, and the application's with what they are. */
const extensionSection = (extension: CatalogExtension): string =>
  sections(
    `### ${code(extension.id)} — ${extension.description}`,
    `Names a widget of kind ${extension.acceptedBy.map(code).join(", ")} may use:`,
    extension.names
      .map((entry) => `- ${code(entry.name)} — ${entry.description ?? "standard"}${scoped(entry.scope)}`)
      .join("\n") || "None.",
  );

function recipesSection(recipes: readonly Recipe[]): string | undefined {
  if (recipes.length === 0) return undefined;
  return sections(
    "## Recipes\n\nHow common changes are made. Each example shows only the keys the recipe is about: merge them into the widget's template.",
    ...recipes.map((recipe) =>
      sections(
        `### ${recipe.title}\n\nFor: ${recipe.kinds.map(code).join(", ")}.`,
        recipe.steps.map((step, index) => `${index + 1}. ${step}`).join("\n"),
        block(recipe.example),
      ),
    ),
  );
}

function catalogSection(catalog: Catalog, detailed: ReadonlySet<string> | undefined): string {
  const full = catalog.widgets.filter((widget) => detailed === undefined || detailed.has(widget.type));
  const brief = catalog.widgets.filter((widget) => detailed !== undefined && !detailed.has(widget.type));
  return sections(
    "## The catalog — what this application has",
    detailed === undefined
      ? "### Widgets"
      : "### Widgets this page uses\n\nDescribed in full. The application's other widgets are listed after them by name: ask for the full catalog before using one of those.",
    ...full.map(widgetSection),
    listed(
      "### Other widgets",
      brief.map((widget) => `- ${code(widget.type)}${described(widget.description)}${scoped(widget.scope)}`),
    ),
    sections("### Actions (a reaction's `call`)", catalog.actions.map(actionLines).join("\n") || "None."),
    ...catalog.extensions.map(extensionSection),
    listed(
      "### Predicates (a condition's `is`)",
      catalog.predicates.map(
        ({ name, phrase, takesValue, description }) =>
          `- ${code(name)} — "<path> ${phrase}${takesValue ? " <to>" : ""}": ${description}`,
      ),
    ),
    listed(
      "### Appearances (`appear`, `disappear`)",
      catalog.appearances.map(({ name, description }) => `- ${code(name)} — ${description}`),
    ),
    "### Layout engines\n\nA layout's shape is its engine's own. Each is shown holding one cell:",
    ...catalog.layoutEngines.map((engine) => sections(`#### ${code(engine.name)}`, block(engine.example))),
  );
}

/** The instructions, whole: the guide, how the answer goes back, the recipes, the catalog — and the page, when they are for one. */
export function aiInstructions({
  catalog,
  recipes = [],
  page,
  detail = "page",
  handBack,
  onScreen,
}: AiInstructionsInput): string {
  const detailed = page === undefined || detail !== "page" ? undefined : new Set(widgetTypesIn(page));
  const kinds = new Set(
    catalog.widgets
      .filter((widget) => detailed === undefined || detailed.has(widget.type))
      .map((widget) => widget.kind),
  );
  return `${sections(
    GUIDE,
    handBack === undefined ? undefined : `## How your answer is used\n\n${handBack}`,
    // The recipes of the widgets described in full: a page's own, or the application's — never one for a kind
    // nothing here implements.
    recipesSection(recipes.filter((recipe) => recipe.kinds.some((kind) => kinds.has(kind)))),
    detail === "none" ? undefined : catalogSection(catalog, detailed),
    page === undefined
      ? undefined
      : sections(
          `## The page to change: ${code(page.page)}`,
          onScreen === undefined ? undefined : onScreenText(onScreen),
          PAGE_IS_DATA,
          block(page),
        ),
  )}\n`;
}
