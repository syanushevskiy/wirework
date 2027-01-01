/** The FlexLayout plugin: the shared engine promises, and its tree helpers. */
import { Actions, DockLocation, Model, type Action, type IJsonModel } from "flexlayout-react";
import { describe, expect, it } from "vitest";
import { layoutEngineProblems } from "@wirework/engine";
import { flexLayoutEngine } from "../engine";
import { flexLayoutEngine as lazyEngine } from "../lazy";
import type { FlexLayoutModelJson } from "../schema";
import { addTab, asWritten, emptyModel, reconcile, removeTab, tabIds } from "../tree";

const withTabs = (ids: string[], selected: number) => ({
  global: {},
  layout: {
    type: "row",
    children: [
      {
        type: "tabset",
        id: "main",
        selected,
        children: ids.map((id) => ({ type: "tab", id, name: id, component: "cell" })),
      },
    ],
  },
});

const selectedOf = (model: FlexLayoutModelJson): unknown =>
  ((model.layout as { children: { selected?: number }[] }).children[0] ?? {}).selected;

describe("flexLayoutEngine", () => {
  it("keeps every layout-engine promise", () => {
    expect(layoutEngineProblems(flexLayoutEngine)).toEqual([]);
    expect(layoutEngineProblems(lazyEngine)).toEqual([]);
  });

  it("applyChange reconciles the library's model with the cell list", () => {
    const template = flexLayoutEngine.appendCell(flexLayoutEngine.empty(), {
      id: "a",
      widget: "w",
      model: "widgets.a",
      template: "default",
    });
    // The library reports a model that still has a tab for a removed cell and lacks "a".
    const changed = flexLayoutEngine.applyChange(template, withTabs(["gone"], 0));
    expect(tabIds(changed.model)).toEqual(["a"]);
  });
});

describe("spotFor", () => {
  it("regression: names the group of tabs a new widget goes into, for that is not the end of the page", () => {
    const group = (id: string) => ({ type: "tabset", children: [{ type: "tab", id, name: id, component: "cell" }] });
    const model = { global: {}, layout: { type: "row", children: [group("a"), group("b")] } };
    const template = { ...flexLayoutEngine.empty(), model };
    const next = flexLayoutEngine.appendCell(template, { id: "c", widget: "w", model: "widgets.c", template: "t" });
    expect(tabIds(next.model)).toEqual(["a", "c", "b"]);
    expect(flexLayoutEngine.spotFor?.(template)).toBe("the first group of tabs");
  });
});

describe("validate", () => {
  const cell = (id: string) => ({ id, widget: "w", model: `widgets.${id}`, template: "default" });
  const template = (model: FlexLayoutModelJson, ...ids: string[]) => ({
    engine: "flexlayout" as const,
    cells: ids.map(cell),
    model,
  });

  it("says nothing about a document the library shows, whose tabs are the cells", () => {
    expect(flexLayoutEngine.validate?.(template(withTabs(["a", "b"], 0), "a", "b"))).toEqual([]);
  });

  it("names a tab without a cell and a cell without a tab", () => {
    expect(flexLayoutEngine.validate?.(template(withTabs(["a", "gone"], 0), "a", "b"))).toEqual([
      'tab "gone" has no cell',
      'cell "b" has no tab in the model',
    ]);
  });

  it("finds a document the library cannot build its model from: the page would crash on it", () => {
    const model = withTabs(["a"], 0);
    const nonsense = {
      ...model,
      layout: { ...model.layout, children: [...model.layout.children, { type: "nonsense" }] },
    };
    const problems = flexLayoutEngine.validate?.(template(nonsense, "a")) ?? [];
    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain("the model is not one FlexLayout can show");
  });
});

describe("a change of the library's document", () => {
  const tab = (id: string) => ({ type: "tab", id, name: id, component: "cell" });
  /** As a person writes it: no ids but those of the cells, a default spelled out, one setting. */
  const written: FlexLayoutModelJson = {
    global: { tabSetEnableTabStrip: true },
    layout: {
      type: "row",
      children: [
        { type: "tabset", weight: 100, children: [tab("a"), tab("b")] },
        {
          type: "row",
          weight: 60,
          children: [
            { type: "tabset", weight: 30, selected: 0, children: [tab("c")] },
            { type: "tabset", id: "main", children: [tab("d")] },
          ],
        },
      ],
    },
  };
  /** The document after the actions, which are given the ids that the library made up for this reading. */
  const after = (
    document: FlexLayoutModelJson,
    ...actions: ((model: Model, parentOf: (tab: string) => string) => Action)[]
  ) => {
    const model = Model.fromJson({
      ...(structuredClone(document) as unknown as IJsonModel),
      global: { ...document.global, tabEnableClose: false, tabEnableDrag: false },
    });
    const writing = () => model.toJson() as unknown as FlexLayoutModelJson;
    const drawn = writing();
    // Edit layout is pressed: the tabs may be dragged from now on.
    model.doAction(Actions.updateModelAttributes({ tabEnableDrag: true }));
    const parentOf = (id: string) => model.getNodeById(id)?.getParent()?.getId() ?? "";
    for (const action of actions) model.doAction(action(model, parentOf));
    return asWritten(document, drawn, writing());
  };
  const tabsets = (model: FlexLayoutModelJson) => {
    const [first, right] = (model.layout as { children: Record<string, unknown>[] }).children;
    const [second, third] = (right as { children: Record<string, unknown>[] }).children;
    return { first, right, second, third };
  };

  it("regression: a document nobody changed is the one that was written, to the letter", () => {
    expect(JSON.stringify(after(written))).toBe(JSON.stringify(written));
  });

  it("regression: a tabset that was pressed is no change", () => {
    const pressed = after(written, (_, parentOf) => Actions.setActiveTabset(parentOf("c"), Model.MAIN_LAYOUT_ID));
    expect(JSON.stringify(pressed)).toBe(JSON.stringify(written));
  });

  it("regression: a splitter that was moved changes the weights beside it, and nothing else", () => {
    const moved = after(written, (model, parentOf) =>
      Actions.adjustWeights(model.getNodeById(parentOf("c"))?.getParent()?.getId() ?? "", [70, 30]),
    );
    const expected = structuredClone(written);
    Object.assign(tabsets(expected).second ?? {}, { weight: 70 });
    Object.assign(tabsets(expected).third ?? {}, { weight: 30 });
    expect(moved).toEqual(expected);
    expect(Object.keys(tabsets(moved).second ?? {})).toEqual(["type", "weight", "selected", "children"]);
  });

  it("a value that becomes the default is taken out of the document, not left as it was", () => {
    const chosen = after(written, () => Actions.selectTab("b"));
    expect(tabsets(chosen).first).toMatchObject({ selected: 1 });
    expect(tabsets(after(chosen, () => Actions.selectTab("a"))).first).toEqual(tabsets(written).first);
  });

  it("a tab moved to an edge gets a tabset without the id that the library made up; one's own ids stay", () => {
    const moved = after(written, () => Actions.moveNode("b", "main", DockLocation.RIGHT, -1));
    expect(JSON.stringify(moved)).not.toContain("#");
    expect(tabIds(moved)).toEqual(["a", "c", "d", "b"]);
    expect(tabsets(moved).first).toEqual({ type: "tabset", weight: 100, children: [tab("a")] });
    expect(JSON.stringify(moved)).toContain('"id":"main"');
    const cells = ["a", "b", "c", "d"].map((id) => ({ id, widget: "w", model: `widgets.${id}`, template: "default" }));
    expect(flexLayoutEngine.validate?.({ engine: "flexlayout", cells, model: moved })).toEqual([]);
  });

  it("regression: a row that holds nothing but another row is not taken for it", () => {
    const inner = { type: "row", weight: 100, children: [{ type: "tabset", id: "main", children: [tab("a")] }] };
    const two = { ...inner, children: [...inner.children, { type: "tabset", weight: 40, children: [tab("b")] }] };
    const document: FlexLayoutModelJson = { layout: { type: "row", children: [two] } };
    expect(after(document)).toEqual(document);
  });

  it("two empty tabsets keep the ids they were written with, made up or not: the library refuses one id twice", () => {
    const empty = (id: string) => ({ type: "tabset", id, enableDeleteWhenEmpty: false, children: [] });
    const document: FlexLayoutModelJson = {
      layout: { type: "row", children: [empty("#1"), empty("#2"), { type: "tabset", children: [tab("a")] }] },
    };
    expect(after(document)).toEqual(document);
  });

  it("a row that the library dissolves leaves its weight to what stood in it", () => {
    const document: FlexLayoutModelJson = {
      layout: {
        type: "row",
        children: [
          { type: "row", weight: 25, children: [{ type: "tabset", weight: 100, children: [tab("a")] }] },
          { type: "row", weight: 35, children: [{ type: "tabset", children: [tab("b")] }] },
          { type: "tabset", weight: 40, children: [tab("c")] },
        ],
      },
    };
    expect((after(document).layout as { children: unknown[] }).children).toEqual([
      { type: "tabset", weight: 25, children: [tab("a")] },
      { type: "tabset", weight: 35, children: [tab("b")] },
      { type: "tabset", weight: 40, children: [tab("c")] },
    ]);
  });
});

describe("tree helpers", () => {
  it("addTab appends to the main tabset and selects it; creates the tabset when missing", () => {
    expect(tabIds(addTab(emptyModel(), "a"))).toEqual(["a"]);
    const noTabset: FlexLayoutModelJson = { global: {}, layout: { type: "row", children: [] } };
    expect(tabIds(addTab(noTabset, "a"))).toEqual(["a"]);
    expect(selectedOf(addTab(withTabs(["a"], 0), "b"))).toBe(1);
  });

  it("regression: removing an EARLIER tab keeps the selected tab selected", () => {
    const next = removeTab(withTabs(["custom-1", "custom-2", "custom-3"], 1), "custom-1");
    expect(tabIds(next)).toEqual(["custom-2", "custom-3"]);
    expect(selectedOf(next)).toBe(0); // still custom-2
  });

  it("removing the selected tab selects a neighbour in range; a later tab leaves the index alone", () => {
    expect(selectedOf(removeTab(withTabs(["a", "b", "c"], 2), "c"))).toBe(1);
    expect(selectedOf(removeTab(withTabs(["a", "b", "c"], 0), "b"))).toBe(0);
    expect(selectedOf(removeTab(withTabs(["a"], 0), "a"))).toBe(0);
  });

  it("reconcile drops tabs without cells and adds tabs for new cells", () => {
    expect(tabIds(reconcile(withTabs(["a", "stale"], 0), ["a", "new"]))).toEqual(["a", "new"]);
  });
});
