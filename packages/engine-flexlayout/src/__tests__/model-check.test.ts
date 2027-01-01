/**
 * The check of FlexLayout's document that needs no library (model-check.ts), held to the library: for every document
 * here the two say the same — a problem exactly where `Model.fromJson` throws.
 */
import { Model, type IJsonModel } from "flexlayout-react";
import { describe, expect, it } from "vitest";
import { modelProblems } from "../model-check";
import type { FlexLayoutModelJson } from "../schema";

const tab = (id: string) => ({ type: "tab", id, name: id, component: "cell" });
const tabset = (...children: unknown[]) => ({ type: "tabset", children });
const row = (...children: unknown[]) => ({ type: "row", children });
const page = (layout: unknown, more: object = {}) => ({ global: {}, layout, ...more }) as FlexLayoutModelJson;

function libraryRefuses(model: FlexLayoutModelJson): boolean {
  try {
    Model.fromJson(structuredClone(model) as unknown as IJsonModel);
    return false;
  } catch {
    return true;
  }
}

const documents: [string, FlexLayoutModelJson][] = [
  ["tabs in tabsets in rows", page(row(tabset(tab("a"), tab("b")), row(tabset(tab("c")))))],
  ["an empty layout", page({})],
  ["children that are null", page({ type: "row", children: null })],
  ["a tab without a type", page(row(tabset({ id: "a" })))],
  ["a group of tabs", page(row(tabset({ type: "tabgroup", children: [tab("a"), { type: "row", id: "b" }] })))],
  [
    "borders on every side",
    page(row(), { borders: ["top", "bottom", "left", "right"].map((location) => ({ location, children: [] })) }),
  ],
  ["a border's tab", page(row(tabset(tab("a"))), { borders: [{ location: "left", children: [tab("b")] }] })],
  ["a window of its own", page(row(tabset(tab("a"))), { subLayouts: { w: { layout: row(tabset(tab("b"))) } } })],
  ["the old name of windows", page(row(tabset(tab("a"))), { popouts: { w: { layout: row(tabset(tab("b"))) } } })],
  ["a row in a tabset", page(row(tabset(row())))],
  ["a tab in a row", page(row(tab("a")))],
  ["a child without a type in a row", page(row({ children: [] }))],
  ["a type nobody knows", page(row({ type: "nonsense" }))],
  ["a type that is null", page(row(tabset({ type: null, id: "a" })))],
  ["one id twice", page(row(tabset(tab("a")), tabset(tab("a"))))],
  ["one id for a tab and a tabset", page(row({ type: "tabset", id: "a", children: [tab("a")] }))],
  [
    "one id in a window and on the page",
    page(row(tabset(tab("a"))), { subLayouts: { w: { layout: row(tabset(tab("a"))) } } }),
  ],
  [
    "one id on the page and in a window under its old name",
    page(row(tabset(tab("a"))), { popouts: { w: { layout: row(tabset(tab("a"))) } } }),
  ],
  [
    "one id on the page and in a window with the name of the page's own layout",
    page(row(tabset(tab("a"))), { subLayouts: { __main_layout_id__: { layout: row(tabset(tab("a"))) } } }),
  ],
  ["two ids that are null", page(row(tabset({ type: "tab", id: null }, { type: "tab", id: null })))],
  ["a border on no side", page(row(), { borders: [{ children: [] }] })],
  ["two borders on one side", page(row(), { borders: [{ location: "top" }, { location: "top" }] })],
  // The library names a border by its side, whatever id is written on it.
  [
    "two borders on one side, each with an id of its own",
    page(row(), {
      borders: [
        { location: "left", id: "one", children: [] },
        { location: "left", id: "two", children: [] },
      ],
    }),
  ],
  ["a border with the id of a tab", page(row(tabset(tab("a"))), { borders: [{ location: "left", id: "a" }] })],
  ["a tab with the name of a border", page(row(tabset(tab("border_left"))), { borders: [{ location: "left" }] })],
  ["a border in the middle", page(row(), { borders: [{ location: "center", children: [] }] })],
  ["a row in a border", page(row(), { borders: [{ location: "top", children: [row()] }] })],
  ["children that are no list", page({ type: "row", children: 5 })],
  ["children that are an object", page({ type: "row", children: {} })],
  ["an empty place among the children", page(row(null))],
  ["a window without a layout", page(row(), { subLayouts: { w: {} } })],
  ["a window that is null", page(row(), { subLayouts: { w: null } })],
];

/** Numbers that are the same at every run: a failure can be looked at again. */
function random(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 2147483648;
  };
}

/** A tree of anything the format has a word for, most of it where it belongs and some of it not. */
function anyDocument(next: () => number): FlexLayoutModelJson {
  const pick = <T>(...from: T[]): T => from[Math.floor(next() * from.length)] as T;
  const id = () => (next() < 0.5 ? {} : { id: `n${Math.floor(next() * 40)}` });
  const node = (kinds: string[], depth: number): unknown => {
    if (next() < 0.02) return pick<unknown>(null, {}, "text");
    const type = next() < 0.04 ? pick("row", "tabset", "tab", "tabgroup", "border", "x") : pick(...kinds);
    if (type === "tab" || depth > 3) return { ...(next() < 0.9 ? { type } : {}), ...id() };
    const inside = type === "row" ? ["row", "tabset"] : type === "tabset" ? ["tab", "tab", "tabgroup"] : ["tab"];
    const children = Array.from({ length: Math.floor(next() * 4) }, () => node(inside, depth + 1));
    return { type, ...id(), ...(next() < 0.02 ? { children: pick<unknown>(null, 3, {}) } : { children }) };
  };
  const border = () => ({
    location: pick("top", "left", "right", "center", "middle"),
    ...id(),
    children: [node(["tab"], 2)],
  });
  const windows = () => ({ [pick("w", "w", "__main_layout_id__")]: { layout: node(["row"], 1) } });
  return page(node(["row"], 0) ?? {}, {
    ...(next() < 0.15 ? { borders: next() < 0.5 ? [border()] : [border(), border()] } : {}),
    ...(next() < 0.1 ? { [pick("subLayouts", "popouts")]: windows() } : {}),
  });
}

describe("the check of the document without the library", () => {
  it.each(documents)("says of %s what the library says", (_name, model) => {
    expect(modelProblems(model).length > 0).toBe(libraryRefuses(model));
  });

  it("says what the library says of five thousand documents nobody wrote", () => {
    const next = random(28);
    const made = Array.from({ length: 5000 }, () => anyDocument(next));
    const refused = made.filter(libraryRefuses);
    // Enough of both kinds, or this would prove nothing.
    expect(refused.length).toBeGreaterThan(1000);
    expect(made.length - refused.length).toBeGreaterThan(1000);
    expect(made.filter((model) => modelProblems(model).length > 0 !== refused.includes(model))).toEqual([]);
  });

  it("names what is wrong in one sentence", () => {
    expect(modelProblems(page(row({ type: "nonsense" })))).toEqual([
      'the model is not one FlexLayout can show: a row cannot hold a "nonsense" (expected "row" or "tabset")',
    ]);
  });
});
