/**
 * All of the gridstack engine but gridstack: the shared column grid's template and operations (@wirework/engine-grid)
 * under this engine's name, and where the cells will stand. Nothing here may import the library, not even for a type
 * beyond `import type`: the lazy entry (lazy.ts) is this file.
 */
import { gridOperations, gridPlacementsSchema, gridPlaces, type GridPlacements } from "@wirework/engine-grid";
import type { LayoutEngineRules } from "@wirework/react";
import { DEFAULT_GRIDSTACK_MARGIN_PX, gridstackPageSchema, gridstackSettings, type GridstackPage } from "./schema";

export const gridstackRules: LayoutEngineRules<GridstackPage, GridPlacements> = {
  name: "gridstack",
  template: gridstackPageSchema,
  change: gridPlacementsSchema,
  ...gridOperations<GridstackPage>({ empty: () => ({ engine: "gridstack", cells: [] }) }),
  // gridstack's margin lies inside a cell, on each of its sides.
  places: (template) =>
    gridPlaces(template, {
      rowHeight: gridstackSettings(template).cellHeight - 2 * DEFAULT_GRIDSTACK_MARGIN_PX,
      gap: 2 * DEFAULT_GRIDSTACK_MARGIN_PX,
      edge: DEFAULT_GRIDSTACK_MARGIN_PX,
    }),
};
