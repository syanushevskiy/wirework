/**
 * What this APPLICATION says of itself to whoever changes its pages — a
 * person, or an AI agent (doc/ADR/0032-ai-instructions.md): its CATALOG,
 * read from the registries the host booted, and the recipes of the widgets
 * it uses. One place, four readers: the customize bar's "Export AI
 * instructions…" (the page on screen), the script that writes `doc/ai/` at
 * build time, the MCP server (doc/ADR/0030-mcp-server.md), and the demo's
 * own page "AI instructions", where anybody reads the text and downloads it.
 *
 * Nothing here is written by hand about a widget: a new widget, action or
 * table tool is in the catalog the moment it is registered.
 */
import { GRID_TABLE_POINTS } from "@wirework/ag-grid";
import { aiInstructions, describeCatalog, type Catalog, type CatalogInput } from "@wirework/engine";
import type { ExtensionPoint, Recipe } from "@wirework/schema";
import { MENU_ICONS, tableRecipes } from "@wirework/widget-contracts";
import type { InstructionFile } from "./files";

/**
 * The extension points this application's widgets read: a table's tools, row actions, cells and menu filters — as
 * an application with the grid table has them, the grid taking every one — and a menu's icons.
 */
export const EXTENSION_POINTS: readonly ExtensionPoint[] = [...GRID_TABLE_POINTS, MENU_ICONS];

/** How the common changes are made: the recipes of the widgets' owners. */
export const RECIPES: readonly Recipe[] = tableRecipes;

/** What the catalog is read from: the registries of a booted host and its collected pieces (`boot()` hands out both). */
export type Application = Omit<CatalogInput, "extensionPoints">;

/** The application's catalog, from its registries and its collected pieces. */
export const applicationCatalog = (application: Application): Catalog =>
  describeCatalog({ ...application, extensionPoints: EXTENSION_POINTS });

/** How a change goes back when the reader works in the application's SOURCE. */
const SOURCE_HAND_BACK = [
  "You are working in the application's source. A page is a folder, `apps/playground/src/pages/<page>/`, that holds the page file in four parts:",
  "",
  "- `page.json` — `kind`, `version`, `page`, `route`;",
  "- `viewModel.json` — `templates` and `on`;",
  "- `widgets.json` — `widgets`;",
  "- `roles.json` — `roles` (`{}` where no role says anything).",
  "",
  "Edit those files. The application reads them when it starts and refuses to start on a page it cannot use — its message names the file and what is wrong. The catalog below is also `doc/ai/catalog.json`, as data.",
].join("\n");

/**
 * THE APPLICATION'S INSTRUCTIONS FOR AN AI AGENT, AS FILES — the same two whoever makes them: the script that
 * writes `doc/ai/` at build time (build.ts) and the running application, for its page "AI instructions". No page
 * is in them: they say what the application has, not what one page holds.
 */
export function applicationFiles(application: Application): Record<InstructionFile, string> {
  const catalog = applicationCatalog(application);
  return {
    "instructions.md": aiInstructions({ catalog, recipes: RECIPES, handBack: SOURCE_HAND_BACK }),
    "catalog.json": `${JSON.stringify(catalog, null, 2)}\n`,
  };
}
