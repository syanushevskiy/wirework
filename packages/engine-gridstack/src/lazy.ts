/**
 * @wirework/engine-gridstack/lazy — the same engine, gridstack itself asked for by the first page that uses it
 * (doc/ADR/0018-lazy-widgets.md). Register it in place of the one from the main entry; nothing else changes.
 */
import { defineLayoutEngine, type ComponentLoader, type LayoutRendererProps } from "@wirework/react";
import type { GridPlacements } from "@wirework/engine-grid";
import { gridstackRules } from "./rules";
import type { GridstackPage } from "./schema";

export { gridstackRules };
export * from "./schema";

/** For a host that wraps the loading in something of its own: `defineLayoutEngine({ ...gridstackRules, load })`. */
export const loadGridstackView: ComponentLoader<LayoutRendererProps<GridstackPage, GridPlacements>> = () =>
  import("./GridstackView").then((module) => ({ default: module.GridstackView }));

export const gridstackEngine = defineLayoutEngine({ ...gridstackRules, load: loadGridstackView });
