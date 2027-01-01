/**
 * The blocks a page shows while gridstack is on its way (`places`), held to the library: they stand in the columns and
 * rows its own engine gives the cells, the margin kept free inside each. That the browser draws them in one place to the
 * pixel is what the scenario of the page editor on gridstack says (e2e, lazy-layouts.feature).
 */
import { GridStackEngine } from "gridstack";
import { describe, expect, it } from "vitest";
import { gridstackRules } from "../rules";
import { DEFAULT_GRIDSTACK_MARGIN_PX as MARGIN, gridstackSettings, type GridstackPage } from "../schema";

const cell = (id: string, x: number, y: number, w: number, h: number) => ({
  id,
  widget: "w",
  model: `widgets.${id}`,
  template: "default",
  x,
  y,
  w,
  h,
});

function drawn(template: GridstackPage) {
  const { cols, cellHeight } = gridstackSettings(template);
  const engine = new GridStackEngine({ column: cols, float: false });
  for (const { id, x, y, w, h } of template.cells) engine.addNode({ id, x, y, w, h });
  return {
    height: engine.getRow() * cellHeight,
    cells: Object.fromEntries(engine.nodes.map(({ id, x, y, w, h }) => [id, { x, y, w, h }])),
  };
}

/** What the blocks say, in the layout's columns and rows. */
function said(template: GridstackPage) {
  const { cols, cellHeight } = gridstackSettings(template);
  const places = gridstackRules.places?.(template);
  const columns = (length: string, margins: number): number => {
    // gridstack's columns share the whole width: the gaps lie inside them.
    const [taken = NaN, of = NaN, count = NaN, more = NaN] =
      /^calc\(\(100% - (\d+)px\) \/ (\d+) \* (\d+) \+ (\d+)px\)$/.exec(length)?.slice(1).map(Number) ?? [];
    expect([taken, of]).toEqual([2 * MARGIN * cols, cols]);
    expect(more - 2 * MARGIN * count).toBe(margins);
    return count;
  };
  const rows = (length: string, margins: number): number => (Number(length.slice(0, -2)) - margins) / cellHeight;
  return {
    height: Number(places?.height.slice(0, -2)),
    cells: Object.fromEntries(
      (places?.cells ?? []).map(({ id, left, top, width, height }) => [
        id,
        {
          x: columns(left, MARGIN),
          y: rows(top, MARGIN),
          w: columns(width, -2 * MARGIN),
          h: rows(height, -2 * MARGIN),
        },
      ]),
    ),
  };
}

const page = (cells: GridstackPage["cells"], more: Partial<GridstackPage> = {}): GridstackPage => ({
  engine: "gridstack",
  cells,
  ...more,
});

const pages: [string, GridstackPage][] = [
  ["an empty page", page([])],
  ["cells side by side and below", page([cell("a", 0, 0, 8, 2), cell("b", 8, 0, 4, 5), cell("c", 0, 2, 8, 3)])],
  [
    "a page with gaps, which close upwards",
    page([cell("a", 0, 3, 6, 2), cell("b", 3, 9, 6, 1), cell("c", 9, 4, 3, 1)]),
  ],
  ["another grid", page([cell("a", 0, 0, 3, 1), cell("b", 3, 0, 2, 2)], { cols: 5, cellHeight: 64 })],
];

describe("the blocks shown while gridstack is on its way", () => {
  it.each(pages)("stand where the library puts the cells: %s", (_name, template) => {
    expect(said(template)).toEqual(drawn(template));
  });
});
