/**
 * The tables' recipes name this kind too (`grid-table` in their `kinds`):
 * each example must be a template the GRID's contract accepts — a recipe
 * that names a setting the grid does not have fails here, not in a page an
 * AI agent wrote from it. And an application that has the grid says of the
 * table's extension points that the grid takes their names.
 */
import { describe, expect, it } from "vitest";
import { tableRecipes } from "@wirework/widget-contracts";
import { GRID_TABLE_KIND, GRID_TABLE_POINTS, gridTableContract } from "../contract";

const forTheGrid = tableRecipes.filter((recipe) => recipe.kinds.includes(GRID_TABLE_KIND));

describe("the tables' recipes, for the grid table", () => {
  it("name the grid among their kinds", () => {
    expect(forTheGrid.length).toBeGreaterThan(0);
  });

  it.each(forTheGrid.map((recipe) => [recipe.id, recipe] as const))(
    "%s: its example is a template the grid accepts",
    (_id, recipe) => {
      const inputs = recipe.example["inputs"] as Record<string, string> | undefined;
      const read = gridTableContract.viewModel.safeParse({
        ...recipe.example,
        inputs: { rows: "invoices.rows", ...inputs },
      });
      expect(read.success ? [] : read.error.issues).toEqual([]);
    },
  );

  it("refuses a standard button described wrongly, as the other tables do", () => {
    const read = gridTableContract.viewModel.safeParse({
      inputs: { rows: "invoices.rows" },
      toolbar: [{ name: "button", params: { label: "No id" } }],
    });
    expect(read.success ? [] : read.error.issues.map((issue) => issue.path.join("."))).toEqual(["toolbar.0.params.id"]);
  });
});

describe("the table's extension points, with the grid", () => {
  it("say the grid takes every one of them", () => {
    expect(GRID_TABLE_POINTS.map((point) => point.id)).toEqual([
      "table/toolbar-items",
      "table/row-actions",
      "table/cells",
      "table/menu-filters",
    ]);
    expect(GRID_TABLE_POINTS.filter((point) => !point.acceptedBy.includes(GRID_TABLE_KIND))).toEqual([]);
  });
});
