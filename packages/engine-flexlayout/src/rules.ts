/**
 * All of the FlexLayout engine but FlexLayout — a TREE layout, the convincing proof of the
 * plugin boundary: no x/y/w/h, the change payload is the library's whole
 * model document, and cells are tabs. Still just the contract's operations. Nothing here may import the library, not
 * even for a type beyond `import type`: the lazy entry (lazy.ts) is this file.
 */
import type { CellBase } from "@wirework/schema";
import type { LayoutEngineRules } from "@wirework/react";
import { modelProblems } from "./model-check";
import { flexLayoutModelSchema, flexLayoutPageSchema, type FlexLayoutModelJson, type FlexLayoutPage } from "./schema";
import { addTab, emptyModel, panePlaces, reconcile, removeTab, tabIds } from "./tree";

export const flexLayoutRules: LayoutEngineRules<FlexLayoutPage, FlexLayoutModelJson> = {
  name: "flexlayout",
  template: flexLayoutPageSchema,
  change: flexLayoutModelSchema,
  empty: () => ({ engine: "flexlayout", cells: [], model: emptyModel() }),
  cells: (template) => template.cells,
  appendCell: (template, cell: CellBase) => ({
    ...template,
    cells: [...template.cells, cell],
    model: addTab(template.model, cell.id),
  }),
  spotFor: () => "the first group of tabs",
  removeCell: (template, cellId) => ({
    ...template,
    cells: template.cells.filter((cell) => cell.id !== cellId),
    model: removeTab(template.model, cellId),
  }),
  /** The library's document, reconciled with the cell list (it may lag one edit behind). */
  applyChange: (template, model) => ({
    ...template,
    model: reconcile(
      model,
      template.cells.map((cell) => cell.id),
    ),
  }),
  /** Every tab must be a cell and every cell a tab, in a document the library can show. */
  validate: (template) => {
    const tabs = new Set(tabIds(template.model));
    const cells = new Set(template.cells.map((cell) => cell.id));
    return [
      ...modelProblems(template.model),
      ...[...tabs].filter((id) => !cells.has(id)).map((id) => `tab "${id}" has no cell`),
      ...[...cells].filter((id) => !tabs.has(id)).map((id) => `cell "${id}" has no tab in the model`),
    ];
  },
  // The height is the stylesheet's (styles.css).
  places: (template) => ({ height: "var(--ww-flexlayout-height, 32rem)", cells: panePlaces(template.model) }),
};
