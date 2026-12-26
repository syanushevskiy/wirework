import { describe, expect, it } from "vitest";
import { infiniteTableContract } from "@wirework/widget-contracts";
import { AG_GRID_TABLE_TYPE, agGridTable, gridTableContract } from "../index";

const bound = { inputs: { rows: "page.data" } };

describe("the grid-table contract", () => {
  it("is an infinite table: the same ports, the same events, the same settings with their defaults", () => {
    expect(gridTableContract.io).toBe(infiniteTableContract.io);
    expect(gridTableContract.events).toBe(infiniteTableContract.events);
    const grid = gridTableContract.viewModel.parse(bound);
    const table = infiniteTableContract.viewModel.parse(bound);
    expect(grid).toEqual({ ...table, filtersMenu: [] });
  });

  it("takes a filters menu: names with params", () => {
    const parsed = gridTableContract.viewModel.parse({
      ...bound,
      filtersMenu: [
        { name: "values", params: { id: "runner", options: [{ value: "qa-1" }] } },
        { name: "failed-only" },
      ],
    });
    expect(parsed.filtersMenu.map((filter) => filter.name)).toEqual(["values", "failed-only"]);
  });

  it("refuses a menu filter whose name is not kebab-case, and a key it does not know", () => {
    expect(gridTableContract.viewModel.safeParse({ ...bound, filtersMenu: [{ name: "Failed Only" }] }).success).toBe(
      false,
    );
    expect(
      gridTableContract.viewModel.safeParse({ ...bound, filtersMenu: [{ name: "text", label: "Message" }] }).success,
    ).toBe(false);
  });

  it("is implemented by a definition whose component is loaded when a page shows it", () => {
    expect(agGridTable.type).toBe(AG_GRID_TABLE_TYPE);
    expect(agGridTable.kind).toBe("grid-table");
    expect(agGridTable.viewModel).toBe(gridTableContract.viewModel);
  });
});
