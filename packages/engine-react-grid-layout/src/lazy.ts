/**
 * @wirework/engine-react-grid-layout/lazy — the same engine, react-grid-layout itself asked for by the first page that
 * uses it (doc/ADR/0018-lazy-widgets.md). Register it in place of the one from the main entry; nothing else changes.
 */
import { defineLayoutEngine, type ComponentLoader, type LayoutRendererProps } from "@wirework/react";
import type { GridPlacements } from "@wirework/engine-grid";
import { reactGridLayoutRules } from "./rules";
import type { GridPage } from "./schema";

export { reactGridLayoutRules };
export * from "./schema";

/** For a host that wraps the loading in something of its own: `defineLayoutEngine({ ...reactGridLayoutRules, load })`. */
export const loadGridLayoutView: ComponentLoader<LayoutRendererProps<GridPage, GridPlacements>> = () =>
  import("./GridLayoutView").then((module) => ({ default: module.GridLayoutView }));

export const reactGridLayoutEngine = defineLayoutEngine({ ...reactGridLayoutRules, load: loadGridLayoutView });
