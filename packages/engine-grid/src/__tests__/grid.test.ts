/** The grid operations both grid engines are built on. */
import { describe, expect, it } from "vitest";
import { gridOperations, gridPlacementsSchema, gridPlaces, type GridTemplate } from "../index";

interface Template extends GridTemplate {
  engine: "test-grid";
}

const grid = gridOperations<Template>({ empty: () => ({ engine: "test-grid", cells: [] }) });
const cell = (id: string) => ({ id, widget: "w", model: `widgets.${id}`, template: "default" });

describe("gridOperations", () => {
  it("appends each cell as a full-width band below the lowest one, two rows high", () => {
    const two = grid.appendCell(grid.appendCell(grid.empty(), cell("a")), cell("b"));
    expect(two.cells.map(({ id, x, y, w, h }) => ({ id, x, y, w, h }))).toEqual([
      { id: "a", x: 0, y: 0, w: 12, h: 2 },
      { id: "b", x: 0, y: 2, w: 12, h: 2 },
    ]);
    expect(grid.cells(two).map((placed) => placed.id)).toEqual(["a", "b"]);
  });

  it("gives a tall cell twice the rows, below the lowest one", () => {
    const two = grid.appendCell(grid.appendCell(grid.empty(), cell("a"), "tall"), cell("b"));
    expect(two.cells.map(({ id, y, h }) => ({ id, y, h }))).toEqual([
      { id: "a", y: 0, h: 4 },
      { id: "b", y: 4, h: 2 },
    ]);
  });

  it("respects the template's own column count and the engine's cell height", () => {
    const narrow = gridOperations<Template>({
      empty: () => ({ engine: "test-grid", cols: 6, cells: [] }),
      cellRows: 3,
    });
    expect(narrow.appendCell(narrow.empty(), cell("a")).cells[0]).toMatchObject({ w: 6, h: 3 });
  });

  it("removes a cell and leaves the others in place", () => {
    const two = grid.appendCell(grid.appendCell(grid.empty(), cell("a")), cell("b"));
    expect(grid.removeCell(two, "a").cells.map((placed) => placed.id)).toEqual(["b"]);
    expect(grid.removeCell(two, "ghost")).toEqual(two);
  });

  describe("placeCell — a cell that was taken out, where another layout has it", () => {
    const at = (id: string, x: number, y: number, w: number, h: number) => ({ ...cell(id), x, y, w, h });
    /** A page as people make them: a band, two columns of unequal height, a band. */
    const page: Template = {
      engine: "test-grid",
      cells: [at("top", 0, 0, 12, 1), at("left", 0, 1, 6, 4), at("right", 6, 1, 6, 2), at("low", 6, 3, 6, 2)],
    };
    /** What a grid library does after a removal: every gap closed upwards. */
    const settledWithout = (id: string, moves: Record<string, number>): Template => {
      const { cells, ...rest } = grid.removeCell(page, id);
      return { ...rest, cells: cells.map((other) => ({ ...other, y: moves[other.id] ?? other.y })) };
    };

    it("brings it back to its place, its size and its line of the text, the others back where they were", () => {
      expect(grid.placeCell(settledWithout("top", { left: 0, right: 0, low: 2 }), "top", page)).toEqual(page);
      expect(grid.placeCell(settledWithout("right", { low: 1 }), "right", page)).toEqual(page);
      expect(grid.placeCell(settledWithout("low", {}), "low", page)).toEqual(page);
    });

    it("lets what was moved meanwhile stay where it is and make room", () => {
      // The left column was made as wide as the page since: the band comes back above it all.
      const changed: Template = {
        engine: "test-grid",
        cells: [at("left", 0, 0, 12, 4), at("right", 0, 4, 6, 2), at("low", 6, 4, 6, 2)],
      };
      expect(grid.placeCell(changed, "top", page).cells.map(({ id, x, y, w, h }) => [id, x, y, w, h])).toEqual([
        ["top", 0, 0, 12, 1],
        ["left", 0, 1, 12, 4],
        ["right", 0, 5, 6, 2],
        ["low", 6, 5, 6, 2],
      ]);
    });

    it("never leaves two cells over each other, nor a gap", () => {
      const changed: Template = {
        engine: "test-grid",
        cells: [at("top", 0, 0, 4, 3), at("right", 4, 0, 8, 5), at("low", 0, 3, 4, 1)],
      };
      const { cells } = grid.placeCell(changed, "left", page);
      expect(cells.find(({ id }) => id === "left")).toMatchObject({ x: 0, w: 6, h: 4 });
      for (const a of cells) {
        const over = cells.filter(
          (b) => b.id !== a.id && a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h,
        );
        expect(over).toEqual([]);
        const onSomething = cells.some((b) => b.y + b.h === a.y && a.x < b.x + b.w && b.x < a.x + a.w);
        expect(a.y === 0 || onSomething).toBe(true);
      }
    });

    it("fits it into a grid that has fewer columns now", () => {
      const narrow: Template = { engine: "test-grid", cols: 4, cells: [at("top", 0, 0, 4, 1)] };
      expect(grid.placeCell(narrow, "right", page).cells.find(({ id }) => id === "right")).toMatchObject({
        x: 0,
        w: 4,
        h: 2,
      });
      expect(grid.validate(grid.placeCell(narrow, "right", page))).toEqual([]);
    });
  });

  it("applyChange moves the cells a change names and ignores unknown ids", () => {
    const two = grid.appendCell(grid.appendCell(grid.empty(), cell("a")), cell("b"));
    const moved = grid.applyChange(two, { b: { x: 6, y: 0, w: 6, h: 2 }, ghost: { x: 0, y: 0, w: 1, h: 1 } });
    expect(moved.cells.find((placed) => placed.id === "b")).toMatchObject({ x: 6, y: 0, w: 6 });
    expect(moved.cells.find((placed) => placed.id === "a")).toEqual(two.cells[0]);
    expect(moved.cells).toHaveLength(2);
  });

  it("validate names a cell wider than the grid", () => {
    const template: Template = { engine: "test-grid", cells: [{ ...cell("a"), x: 8, y: 0, w: 6, h: 1 }] };
    expect(grid.validate(template)).toEqual(["cells[0] (#a) exceeds the grid: x 8 + w 6 > 12 columns"]);
    expect(grid.validate(grid.empty())).toEqual([]);
  });

  it("finds the place of a cell a billion rows down, or below one as high, as fast as any other", () => {
    const far = 1_000_000_000;
    const at = (id: string, y: number, h: number) => ({ ...cell(id), x: 0, y, w: 12, h });
    const topsOf = (...cells: Template["cells"]) =>
      gridPlaces({ engine: "test-grid", cells }, { rowHeight: 1, gap: 0, edge: 0 }).cells.map(({ top }) => top);
    expect(topsOf(at("a", 0, 2), at("b", far, 1))).toEqual(["0px", "2px"]);
    expect(topsOf(at("a", 0, far), at("b", 5, 1))).toEqual(["0px", `${far}px`]);
  });

  it("refuses a placement that is not whole and positive", () => {
    expect(gridPlacementsSchema.safeParse({ a: { x: 0, y: 0, w: 0, h: 1 } }).success).toBe(false);
    expect(gridPlacementsSchema.safeParse({ a: { x: 1.5, y: 0, w: 1, h: 1 } }).success).toBe(false);
    expect(gridPlacementsSchema.safeParse({ a: { x: 0, y: 0, w: 1, h: 1 } }).success).toBe(true);
  });
});
