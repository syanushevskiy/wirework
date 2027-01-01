/**
 * The blocks a page shows while FlexLayout is on its way (`panePlaces`), held to the library: they stand where it will
 * put the panes, for any document it can show. What it draws is read from its own model, as its rows are laid out: by
 * weight, across and down in turn, without the parts it takes off when it reads the document.
 */
import { Model, Orientation, type IJsonModel, type RowNode, type TabSetNode } from "flexlayout-react";
import { describe, expect, it } from "vitest";
import type { FlexLayoutModelJson } from "../schema";
import { emptyModel, panePlaces } from "../tree";

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

const tab = (id: string) => ({ type: "tab", id, component: "cell" });
const tabset = (id: string, more: object = {}) => ({ type: "tabset", children: [tab(id)], ...more });
const bare = (more: object = {}) => ({ type: "tabset", children: [], ...more });
const row = (weight: number | undefined, ...children: unknown[]) => ({
  type: "row",
  ...(weight === undefined ? {} : { weight }),
  children,
});
const page = (layout: object, global: object = {}) => ({ global, layout }) as FlexLayoutModelJson;

/** The panes as the library lays them out, in shares of the whole: a part's `flex-grow` is a thousand times its weight, one at least. */
function drawn(document: FlexLayoutModelJson): Box[] {
  const model = Model.fromJson(structuredClone(document) as unknown as IJsonModel);
  const boxes: Box[] = [];
  const visit = (node: RowNode | TabSetNode, box: Box): void => {
    if (node.getType() === "tabset") return void boxes.push(box);
    // The one cast: what stands in a row is a row or a tabset.
    const parts = node.getChildren() as (RowNode | TabSetNode)[];
    const growOf = (part: RowNode | TabSetNode) => Math.max(1, part.getWeight() * 1000);
    const whole = parts.reduce((sum, part) => sum + growOf(part), 0);
    let before = 0;
    for (const part of parts) {
      const share = growOf(part) / whole;
      visit(
        part,
        node.getOrientation() === Orientation.HORZ
          ? { ...box, left: box.left + before * box.width, width: share * box.width }
          : { ...box, top: box.top + before * box.height, height: share * box.height },
      );
      before += share;
    }
  };
  const root = model.getRootRow();
  if (model.getMaximizedTabset() !== undefined) return [{ left: 0, top: 0, width: 100, height: 100 }];
  if (root !== undefined) visit(root, { left: 0, top: 0, width: 100, height: 100 });
  return boxes;
}

/** The share a block says it has, half a splitter kept free on each of its sides. */
function said(document: FlexLayoutModelJson): Box[] {
  const share = (length: string, free: string): number => {
    const found = /^calc\(([\d.e-]+)% ([+-] \d+px)\)$/.exec(length);
    expect(found?.[2]).toBe(free);
    return Number(found?.[1]);
  };
  return panePlaces(document).map(({ left, top, width, height }) => ({
    left: share(left, "+ 4px"),
    top: share(top, "+ 4px"),
    width: share(width, "- 8px"),
    height: share(height, "- 8px"),
  }));
}

const rounded = (boxes: Box[]) =>
  boxes.map((box) => Object.values(box).map((share: number) => Math.round(share * 10) / 10 + 0));

const documents: [string, FlexLayoutModelJson][] = [
  ["an empty page", emptyModel()],
  ["one pane", page(row(undefined, tabset("a")))],
  ["panes side by side", page(row(undefined, tabset("a", { weight: 30 }), tabset("b", { weight: 70 })))],
  ["a pane that says no weight", page(row(undefined, tabset("a", { weight: 50 }), tabset("b")))],
  ["panes below each other in one of two", page(row(100, row(40, tabset("a"), tabset("b")), tabset("c")))],
  ["a page that begins downwards", page(row(100, tabset("a"), tabset("b")), { rootOrientationVertical: true })],
  ["a pane left without a widget", page(row(100, tabset("a"), bare(), row(100, bare())))],
  ["an empty pane that the document keeps", page(row(100, tabset("a"), bare({ enableDeleteWhenEmpty: false })))],
  ["empty panes that every page keeps", page(row(100, tabset("a"), bare()), { tabSetEnableDeleteWhenEmpty: false })],
  ["an empty pane nobody may close", page(row(100, tabset("a"), bare({ enableClose: false })))],
  ["nothing but empty panes", page(row(100, bare(), row(100, bare())))],
  ["a pane as large as the whole", page(row(100, tabset("a"), tabset("b", { maximized: true })))],
  ["a pane that weighs nothing", page(row(100, tabset("a", { weight: 0 }), tabset("b")))],
  ["panes that all weigh nothing", page(row(100, tabset("a", { weight: 0 }), tabset("b", { weight: 0 })))],
  ["a row alone in a row", page(row(100, row(30, row(100, tabset("a"), tabset("b", { weight: 25 }))), tabset("c")))],
];

/** Numbers that are the same at every run: a failure can be looked at again. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

function anyDocument(next: () => number): FlexLayoutModelJson {
  let tabs = 0;
  const weight = () => (next() < 0.2 ? {} : { weight: Math.ceil(next() * 100) });
  const part = (depth: number): object => {
    if (depth > 3 || next() < 0.5) {
      tabs += 1;
      const more = { ...weight(), ...(next() < 0.05 ? { enableDeleteWhenEmpty: false } : {}) };
      return next() < 0.2 ? bare(more) : tabset(`t${tabs}`, more);
    }
    return { type: "row", ...weight(), children: some(depth) };
  };
  const some = (depth: number) =>
    Array.from({ length: next() < 0.1 ? 0 : 1 + Math.floor(next() * 3) }, () => part(depth + 1));
  return page({ type: "row", children: some(0) }, next() < 0.2 ? { rootOrientationVertical: true } : {});
}

describe("the blocks shown while FlexLayout is on its way", () => {
  it.each(documents)("stand where the library puts the panes of %s", (_name, document) => {
    expect(rounded(said(document))).toEqual(rounded(drawn(document)));
  });

  it("stand where the library puts the panes of a thousand documents nobody wrote", () => {
    const next = random(18);
    const made = Array.from({ length: 1000 }, () => anyDocument(next));
    // Enough with something to place, or this would prove little.
    expect(made.filter((document) => drawn(document).length > 3).length).toBeGreaterThan(200);
    for (const document of made)
      expect(rounded(said(document)), JSON.stringify(document)).toEqual(rounded(drawn(document)));
  });
});
