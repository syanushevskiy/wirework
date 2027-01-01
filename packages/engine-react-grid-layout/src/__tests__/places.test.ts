/**
 * The blocks a page shows while react-grid-layout is on its way (`places`), held to the library: at every width they
 * stand where its own functions put the cells.
 */
import { bottom, calcGridItemPosition, verticalCompactor, type Layout } from "react-grid-layout/core";
import { describe, expect, it } from "vitest";
import { reactGridLayoutRules } from "../rules";
import { gridSettings, type GridPage } from "../schema";

/** The margin the renderer leaves to the library, between the cells and around them. */
const MARGIN: readonly [number, number] = [10, 10];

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

/** A length as `places` writes it, in a layout this wide. */
function px(length: string, width: number): number {
  const across = /^calc\(\(100% - (\d+)px\) \/ (\d+) \* (\d+) \+ (\d+)px\)$/.exec(length)?.slice(1).map(Number);
  if (across === undefined) return Number(/^(\d+(?:\.\d+)?)px$/.exec(length)?.[1]);
  const [margins = NaN, cols = NaN, count = NaN, more = NaN] = across;
  return ((width - margins) / cols) * count + more;
}

interface Drawn {
  height: number;
  cells: Record<string, number[]>;
}

function drawn(template: GridPage, width: number): Drawn {
  const { cols, rowHeight } = gridSettings(template);
  const written: Layout = template.cells.map(({ id, x, y, w, h }) => ({ i: id, x, y, w, h }));
  const layout = verticalCompactor.compact(written, cols);
  const measures = {
    margin: MARGIN,
    containerPadding: MARGIN,
    containerWidth: width,
    cols,
    rowHeight,
    maxRows: Infinity,
  };
  const boxOf = ({ x, y, w, h }: Layout[number]): number[] => {
    const box = calcGridItemPosition(measures, x, y, w, h);
    return [box.left, box.top, box.width, box.height];
  };
  return {
    height: layout.length === 0 ? 0 : bottom(layout) * (rowHeight + MARGIN[1]) + MARGIN[1],
    cells: Object.fromEntries(layout.map((item) => [item.i, boxOf(item)])),
  };
}

function said(template: GridPage, width: number): Drawn {
  const places = reactGridLayoutRules.places?.(template);
  return {
    height: px(places?.height ?? "", width),
    cells: Object.fromEntries(
      (places?.cells ?? []).map((box) => [
        box.id,
        [box.left, box.top, box.width, box.height].map((length) => px(length, width)),
      ]),
    ),
  };
}

/** By how much the two differ where they differ most; the library puts its cells on whole pixels. */
function off(one: Drawn, other: Drawn): number {
  expect(Object.keys(one.cells).sort()).toEqual(Object.keys(other.cells).sort());
  const apart = Object.entries(one.cells).flatMap(([id, box]) =>
    box.map((length, at) => Math.abs(length - (other.cells[id]?.[at] ?? NaN))),
  );
  return Math.max(Math.abs(one.height - other.height), ...apart);
}

const page = (cells: GridPage["cells"], more: Partial<GridPage> = {}): GridPage => ({
  engine: "react-grid-layout",
  cells,
  ...more,
});

const pages: [string, GridPage][] = [
  ["an empty page", page([])],
  ["cells side by side and below", page([cell("a", 0, 0, 8, 2), cell("b", 8, 0, 4, 5), cell("c", 0, 2, 8, 3)])],
  [
    "a page with gaps, which close upwards",
    page([cell("a", 0, 3, 6, 2), cell("b", 3, 9, 6, 1), cell("c", 9, 4, 3, 1)]),
  ],
  ["cells that want one place", page([cell("a", 0, 0, 6, 2), cell("b", 3, 1, 6, 2), cell("c", 0, 1, 2, 1)])],
  ["another grid", page([cell("a", 0, 0, 3, 1), cell("b", 3, 0, 2, 2)], { cols: 5, rowHeight: 24 })],
];

describe("the blocks shown while react-grid-layout is on its way", () => {
  it.each(pages)("stand where the library puts the cells: %s", (_name, template) => {
    for (const width of [1500, 1181, 390]) expect(off(said(template, width), drawn(template, width))).toBeLessThan(1);
  });
});
