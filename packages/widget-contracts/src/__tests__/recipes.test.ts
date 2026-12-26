/**
 * Every recipe's example is a widget template its kinds ACCEPT: a recipe
 * that names a setting, a port or an event the contract does not have — or a
 * button the standard `button` refuses, which the contract holds its two
 * lists to (table-buttons.test.ts) — fails here, not in an author's page.
 * The grid table's contract is its package's: the same check runs there.
 */
import { describe, expect, it } from "vitest";
import { defineRecipe } from "@wirework/schema";
import { infiniteTableContract } from "../infinite-table";
import { tableRecipes } from "../recipes";
import { tableContract } from "../table";

const contracts = { table: tableContract, "infinite-table": infiniteTableContract };

/** The example as a whole template: with the one input every table must bind. */
const templateOf = (example: Record<string, unknown>) => ({
  ...example,
  inputs: { rows: "invoices.rows", ...(example["inputs"] as Record<string, string> | undefined) },
});

describe("the tables' recipes", () => {
  it("have ids of their own", () => {
    const ids = tableRecipes.map((recipe) => recipe.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(tableRecipes.map((recipe) => [recipe.id, recipe] as const))(
    "%s: its example is a template its kinds accept",
    (_id, recipe) => {
      for (const [kind, contract] of Object.entries(contracts)) {
        if (!recipe.kinds.includes(kind)) continue;
        const read = contract.viewModel.safeParse(templateOf(recipe.example));
        expect(read.success ? [] : read.error.issues).toEqual([]);
      }
    },
  );

  it("are refused where they are written when they say nothing", () => {
    expect(() => defineRecipe({ id: "Not Kebab", title: "x", kinds: ["table"], steps: ["x"], example: {} })).toThrow(
      /kebab-case/,
    );
    expect(() => defineRecipe({ id: "empty", title: "x", kinds: [], steps: [], example: {} })).toThrow(/names no/);
  });
});
