/**
 * What this application ANSWERS an AI agent that asks (doc/ADR/0030-mcp-server.md):
 * the tools and the resources its MCP server offers. Every one is a plain
 * function over what the instructions are made of — the catalog, the
 * recipes, the pages' folders — and over the engine's own check, so a tool
 * says what the application itself would say and has no knowledge of its
 * own. All of them READ: nothing here writes a file or a store.
 *
 *   guide          how a page works, the rules, the recipes — read once
 *   catalog_find   names, a line each: what there is to use
 *   catalog_get    one entry whole: a widget's inputs, events and settings…
 *   page_get       a page's file as it is in the source
 *   page_check     a DRAFT page file, checked as Import checks one — before it is written
 *
 * The answers are small on purpose: a list is capped and says how many more
 * there are, and nothing answers with the whole catalog — that is a
 * resource, for a client that wants it.
 */
import { aiInstructions, exportPageFile, importPageFile, upgradeTrees, type Catalog } from "@wirework/engine";
import type { JsonObject, McpResource, McpTool } from "@wirework/mcp";
import type { Recipe } from "@wirework/schema";
import { DEMO_PAGES, DEMO_ROLES, type DemoPage } from "@wirework/view-data-models-examples";
import type { Playground } from "../host/boot";
import { demoPageFiles, isDemoPage, pageViewModels } from "../pages";
import { RECIPES, applicationCatalog } from "./application";

/** How many entries a search answers at most: the rest is counted, and found by a narrower question. */
const FIND_LIMIT = 20;

/** One thing an author may use, as a search lists it. */
interface Entry {
  sort: string;
  name: string;
  description: string;
  /** The whole entry, for `catalog_get`. */
  whole: unknown;
}

/** " (for the page X)" for what is one page's own — a search's line says whose a name is. */
const scoped = (scope: string | undefined): string => (scope === undefined ? "" : ` (for ${scope})`);

/** Everything the application has to use, as one flat list: the catalog's parts, the recipes and the pages. */
function entriesOf(catalog: Catalog, recipes: readonly Recipe[]): Entry[] {
  return [
    ...catalog.widgets.map((widget) => ({
      sort: "widget",
      name: widget.type,
      description: [widget.kind === undefined ? undefined : `kind ${widget.kind}`, widget.description]
        .filter((part) => part !== undefined)
        .join(" — "),
      whole: widget,
    })),
    ...catalog.actions.map((action) => ({
      sort: "action",
      name: action.name,
      description: `${action.description ?? ""}${scoped(action.scope)}`,
      whole: action,
    })),
    ...catalog.extensions.flatMap((extension) =>
      extension.names.map((entry) => ({
        sort: extension.id,
        name: entry.name,
        description: `${entry.description ?? "standard"}${scoped(entry.scope)}`,
        whole: { ...entry, point: extension.id, acceptedBy: extension.acceptedBy, what: extension.description },
      })),
    ),
    ...catalog.predicates.map((predicate) => ({
      sort: "predicate",
      name: predicate.name,
      description: predicate.description,
      whole: predicate,
    })),
    ...catalog.appearances.map((appearance) => ({
      sort: "appearance",
      name: appearance.name,
      description: appearance.description,
      whole: appearance,
    })),
    ...catalog.layoutEngines.map((engine) => ({
      sort: "layout-engine",
      name: engine.name,
      description: "A layout engine: catalog_get shows a layout of its own shape",
      whole: engine,
    })),
    ...recipes.map((recipe) => ({
      sort: "recipe",
      name: recipe.id,
      description: `${recipe.title} (for ${recipe.kinds.join(", ")})`,
      whole: recipe,
    })),
    ...DEMO_PAGES.map((page) => ({
      sort: "page",
      name: page,
      description: `${demoPageFiles[page].route?.title ?? page} — ${demoPageFiles[page].route?.path ?? "no address"}`,
      whole: { page, route: demoPageFiles[page].route, get: "page_get" },
    })),
  ];
}

const text = (value: unknown): string => (typeof value === "string" ? value : "");

/** The page asked for, or an error that names the pages there are. */
function knownPage(name: unknown): DemoPage {
  if (typeof name === "string" && isDemoPage(name)) return name;
  throw new Error(`There is no page "${text(name)}". The pages: ${DEMO_PAGES.join(", ")}.`);
}

/** The tools and the resources of the application's MCP server, over a booted host. */
export function applicationTools(playground: Playground): { tools: McpTool[]; resources: McpResource[] } {
  const catalog = applicationCatalog(playground);
  const entries = entriesOf(catalog, RECIPES);
  const sorts = [...new Set(entries.map((entry) => entry.sort))];
  const { registry, layoutEngines, actions, predicates, appearances, migrations } = playground;

  const find = ({ query, sort }: JsonObject) => {
    const words = text(query).toLowerCase().split(/\s+/).filter(Boolean);
    const matching = entries.filter(
      (entry) =>
        (sort === undefined || entry.sort === sort) &&
        words.every((word) => `${entry.sort} ${entry.name} ${entry.description}`.toLowerCase().includes(word)),
    );
    return {
      entries: matching.slice(0, FIND_LIMIT).map(({ whole: _whole, ...line }) => line),
      more: Math.max(0, matching.length - FIND_LIMIT),
      sorts,
    };
  };

  const get = ({ sort, name }: JsonObject) => {
    const found = entries.find((entry) => entry.sort === sort && entry.name === name);
    if (found === undefined) {
      throw new Error(`There is no ${text(sort)} "${text(name)}". Ask catalog_find — its sorts: ${sorts.join(", ")}.`);
    }
    return found.whole;
  };

  /** The page as the source has it, brought to today's data format — what a draft of it is checked against. */
  const sourceOf = (page: DemoPage) => {
    const { viewModels } = upgradeTrees({ viewModels: pageViewModels(page) }, { registry, migrations });
    // Never an empty page in its place: a draft held against nothing would pass with whatever it holds.
    if (viewModels === undefined) throw new Error(`The page "${page}" cannot be read as the source has it.`);
    return viewModels;
  };

  /**
   * A draft checked as Import checks a file from somebody else (the engine's `importPageFile`): it must be this
   * page, write only what a page may, and leave no error the page did not have. Nothing is written. The answer is
   * the FIRST thing wrong, as Import says it: fix it and ask again.
   */
  const check = ({ page, file }: JsonObject) => {
    const name = text(page);
    // A page the application has is checked against itself; a new one against an application without it.
    const current = isDemoPage(name) ? sourceOf(name) : { pages: {}, widgets: {} };
    const read = importPageFile(
      {
        viewModels: current,
        registry,
        layoutEngines,
        actions,
        predicates,
        appearances,
        migrations,
        knownRoles: DEMO_ROLES,
      },
      name,
      JSON.stringify(file),
    );
    return "problem" in read ? { ok: false, problem: read.problem } : { ok: true, warnings: read.warnings };
  };

  const tools: McpTool[] = [
    {
      name: "guide",
      description:
        "How a Wirework page works — the page file, the store, reactions, conditions —, the rules for changing one, and recipes for common changes. Read it once before changing any page.",
      input: { properties: {} },
      readOnly: true,
      handler: () => aiInstructions({ catalog, recipes: RECIPES, detail: "none" }),
    },
    {
      name: "catalog_find",
      description: `What this application has to build pages from, a line each (at most ${FIND_LIMIT}; "more" counts the rest): widgets, actions, the names a table takes for its tools, row actions and cells, predicates, appearances, layout engines, recipes, pages. Use it before naming anything in a page file.`,
      input: {
        properties: {
          query: {
            type: "string",
            description: 'Words every entry must hold, in its name or its description: "table", "row button"',
          },
          sort: {
            type: "string",
            description:
              'Only this sort: "widget", "action", "table/row-actions", "recipe", "page"… — the answer lists them',
          },
        },
      },
      readOnly: true,
      handler: find,
    },
    {
      name: "catalog_get",
      description:
        "One entry of the catalog, whole — a widget's inputs, events with their payload and settings with kinds and defaults; an action's parameters; a recipe's steps and example. The sort and the name are catalog_find's.",
      input: {
        properties: {
          sort: { type: "string", description: "The entry's sort, as catalog_find says it" },
          name: { type: "string", description: "The entry's name, as catalog_find says it" },
        },
        required: ["sort", "name"],
      },
      readOnly: true,
      handler: get,
    },
    {
      name: "page_get",
      description:
        "A page's file as it is in the source NOW — its four JSON files as one: its views, its reactions, its widgets' templates, what its roles say. Start a change from this.",
      input: {
        properties: { page: { type: "string", description: "The page's name, as catalog_find lists it (sort: page)" } },
        required: ["page"],
      },
      readOnly: true,
      handler: ({ page }) => demoPageFiles[knownPage(page)],
    },
    {
      name: "page_check",
      description:
        "Check a DRAFT page file before writing it: the application's own check, the one that refuses a page at Import. Answers { ok: true, warnings } or { ok: false, problem } — the problem is the first thing wrong. Nothing is written. Call it for every page file you change, and again after every fix.",
      input: {
        properties: {
          page: { type: "string", description: "The page the file is for" },
          file: { type: "object", description: "The whole page file, as JSON" },
        },
        required: ["page", "file"],
      },
      readOnly: true,
      handler: check,
    },
  ];

  const resources: McpResource[] = [
    {
      uri: "wirework://instructions",
      name: "Instructions",
      description: "The guide, the recipes and the whole catalog as one text (doc/ai/instructions.md)",
      mimeType: "text/markdown",
      read: () => aiInstructions({ catalog, recipes: RECIPES, detail: "all" }),
    },
    {
      uri: "wirework://catalog",
      name: "Catalog",
      description: "Everything the application has to build pages from, as data (doc/ai/catalog.json)",
      mimeType: "application/json",
      read: () => JSON.stringify(catalog),
    },
    ...DEMO_PAGES.map((page) => ({
      uri: `wirework://pages/${page}`,
      name: `Page: ${page}`,
      description: `The page file of "${page}"`,
      mimeType: "application/json",
      read: () => exportPageFile(demoPageFiles[page]),
    })),
  ];

  return { tools, resources };
}
