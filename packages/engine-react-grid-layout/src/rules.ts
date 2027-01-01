/**
 * All of the react-grid-layout engine but react-grid-layout: the shared column grid's template and operations
 * (@wirework/engine-grid) under this engine's name, and where the cells will stand. Change payload = placements by cell
 * id. Nothing here may import the library, not even for a type beyond `import type`: the lazy entry (lazy.ts) is this
 * file.
 */
import { gridOperations, gridPlacementsSchema, gridPlaces, type GridPlacements } from "@wirework/engine-grid";
import type { LayoutEngineRules } from "@wirework/react";
import { gridPageSchema, gridSettings, type GridPage } from "./schema";

/** The library's own margin, between the cells and around them. */
const MARGIN_PX = 10;

export const reactGridLayoutRules: LayoutEngineRules<GridPage, GridPlacements> = {
  name: "react-grid-layout",
  template: gridPageSchema,
  change: gridPlacementsSchema,
  ...gridOperations<GridPage>({ empty: () => ({ engine: "react-grid-layout", cells: [] }) }),
  places: (template) =>
    gridPlaces(template, { rowHeight: gridSettings(template).rowHeight, gap: MARGIN_PX, edge: MARGIN_PX }),
};
