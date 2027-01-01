/**
 * @wirework/engine-flexlayout/lazy — the same engine, FlexLayout itself asked for by the first page that uses it
 * (doc/ADR/0018-lazy-widgets.md). Register it in place of the one from the main entry; nothing else changes.
 */
import { defineLayoutEngine, type ComponentLoader, type LayoutRendererProps } from "@wirework/react";
import { flexLayoutRules } from "./rules";
import type { FlexLayoutModelJson, FlexLayoutPage } from "./schema";

export { flexLayoutRules };
export * from "./schema";
export { addTab, emptyModel, reconcile, removeTab, tabIds } from "./tree";

/** For a host that wraps the loading in something of its own: `defineLayoutEngine({ ...flexLayoutRules, load })`. */
export const loadFlexLayoutView: ComponentLoader<LayoutRendererProps<FlexLayoutPage, FlexLayoutModelJson>> = () =>
  import("./FlexLayoutView").then((module) => ({ default: module.FlexLayoutView }));

export const flexLayoutEngine = defineLayoutEngine({ ...flexLayoutRules, load: loadFlexLayoutView });
