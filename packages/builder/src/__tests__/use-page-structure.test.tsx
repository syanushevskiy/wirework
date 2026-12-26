/**
 * usePageStructure — "Edit layout" opens the edit session on the shown layout's JSON
 * (doc/ADR/0033-page-structure-as-text.md): the text follows the page until it is changed; a change is one unsaved
 * change more, kept by going back and committed by Save; a text the page cannot take says why and is never saved;
 * the session's end is the text's end. Where the change is written is the edit target's to say, and a user's own
 * view holds the page's cells and no other.
 */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_BUILDER_NAMING } from "../use-builder";
import type { Commit, EditableTrees } from "../use-commit";
import type { EditTarget } from "../page-edits";
import { usePageEditing } from "../use-page-editing";
import { usePageStructure } from "../use-page-structure";
import { usePageViews } from "../use-page-views";
import {
  actions,
  box,
  cell,
  counter,
  dial,
  enginesWith,
  gridEngine,
  listEngine,
  registryWith,
  treesWithBoxedCounter,
  treesWithCounter,
} from "./fixtures";

/** The list engine as one that finds fault with an empty layout and with an id called "faulty". */
const strictEngine: typeof listEngine = {
  ...listEngine,
  validate: ({ cells }: { cells: readonly { id: string }[] }) => [
    ...(cells.length === 0 ? ["the list is empty"] : []),
    ...cells.filter(({ id }) => id === "faulty").map(({ id }) => `cell "${id}" has no place`),
  ],
};

interface Props {
  canEdit: boolean;
  target: EditTarget;
  trees: EditableTrees;
  at?: string | undefined;
  roles?: readonly string[] | undefined;
  engine?: typeof listEngine | undefined;
}

function setup(overrides: Partial<Props> = {}) {
  const commit = vi.fn<Commit>();
  const initialProps: Props = { canEdit: true, target: "base", trees: treesWithCounter(), ...overrides };
  const hook = renderHook(
    ({ engine = listEngine, ...props }: Props) => {
      const registry = registryWith(counter, dial, box);
      const layoutEngines = enginesWith(engine, gridEngine);
      const editing = usePageEditing({
        commit,
        registry,
        layoutEngines,
        actions: actions(),
        page: "demo",
        naming: DEFAULT_BUILDER_NAMING,
        ...props,
      });
      const structure = usePageStructure(editing);
      // As a host wires them: the views are given the view the session shows and the trees with the text's change.
      const views = usePageViews({
        commit,
        editLock: undefined,
        registry,
        layoutEngines,
        page: "demo",
        trees: props.trees,
        shownTrees: structure.shownTrees,
        target: props.target,
        roles: props.roles,
        shown: editing.pageView,
        cancelEditing: editing.cancel,
      });
      return { editing, structure, views };
    },
    { initialProps },
  );
  return { commit, initialProps, ...hook };
}

type Hook = ReturnType<typeof setup>;
/** Edit layout, and the text changed to `value`. */
function editAs({ result }: Hook, value: unknown) {
  act(() => result.current.structure.edit());
  act(() => result.current.structure.change(typeof value === "string" ? value : JSON.stringify(value, null, 2)));
}

/** Both trees as the first commit wrote them: a session commits both. */
const committed = ({ commit }: Hook) => commit.mock.calls[0]?.[0] as EditableTrees | undefined;

const listOf = (...cells: unknown[]) => ({ engine: "list", cells });
const EMPTY = listOf();

describe("usePageStructure — the text", () => {
  it("opens the edit session on the shown layout as text, with nothing changed yet", () => {
    const { result } = setup();
    expect(result.current.structure.open).toBe(false);
    act(() => result.current.structure.edit());
    expect(result.current.editing.editing).toBe(true);
    expect(result.current.structure.open).toBe(true);
    expect(JSON.parse(result.current.structure.text)).toEqual(listOf(cell()));
    expect(result.current.structure.pendingChanges).toBe(0);
  });

  it("does not open without the permission — nor later, when it arrives", () => {
    const { result, rerender, initialProps } = setup({ canEdit: false });
    act(() => result.current.structure.edit());
    expect(result.current.structure.open).toBe(false);
    rerender({ ...initialProps, canEdit: true });
    act(() => result.current.editing.startEditing());
    expect(result.current.structure.open).toBe(false);
  });

  it("follows the page while nobody changed it", () => {
    const { result, rerender, initialProps } = setup();
    act(() => result.current.structure.edit());
    const { viewModels, userViewModels } = treesWithCounter();
    rerender({
      ...initialProps,
      trees: { viewModels: { ...viewModels, pages: { demo: { default: EMPTY } } }, userViewModels },
    });
    expect(JSON.parse(result.current.structure.text)).toEqual(EMPTY);
    expect(result.current.structure.pendingChanges).toBe(0);
  });

  it("is the text of the layout INSIDE a container when that is the one edited", () => {
    const { result } = setup({ trees: treesWithBoxedCounter(), at: "custom-2" });
    act(() => result.current.structure.edit());
    expect(JSON.parse(result.current.structure.text)).toEqual(listOf(cell()));
  });

  it("counts no change for a text that says the same in other spacing", () => {
    const hook = setup();
    editAs(hook, JSON.stringify(listOf(cell())));
    expect(hook.result.current.structure.pendingChanges).toBe(0);
    expect(hook.result.current.structure.problem).toBeUndefined();
  });
});

describe("usePageStructure — Save, back to the page, Discard", () => {
  it("commits the text on Save, and the edit ends", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    expect(hook.result.current.structure.pendingChanges).toBe(1);
    let outcome;
    act(() => {
      outcome = hook.result.current.structure.save();
    });
    expect(outcome).toBe("committed");
    expect(hook.commit).toHaveBeenCalledTimes(1);
    expect(hook.commit.mock.calls[0]?.[0]).toMatchObject({ viewModels: { pages: { demo: { default: EMPTY } } } });
    expect(hook.result.current.structure.open).toBe(false);
  });

  it("goes back to the page with the text's change among the session's, and nothing committed", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    act(() => hook.result.current.structure.goBack());
    expect(hook.result.current.structure.open).toBe(false);
    expect(hook.result.current.editing.editing).toBe(true);
    expect(hook.result.current.editing.cells).toEqual([]);
    expect(hook.result.current.structure.pendingChanges).toBe(1);
    expect(hook.commit).not.toHaveBeenCalled();
    // And from there to the text again: it says what the page now is.
    act(() => hook.result.current.structure.show());
    expect(JSON.parse(hook.result.current.structure.text)).toEqual(EMPTY);
    expect(hook.result.current.structure.pendingChanges).toBe(1);
  });

  it("goes back from an untouched text without a change", () => {
    const { result } = setup();
    act(() => result.current.structure.edit());
    act(() => result.current.structure.goBack());
    expect(result.current.structure.pendingChanges).toBe(0);
    expect(result.current.editing.editing).toBe(true);
  });

  it("drops the text with the session, however it ends: the next edit starts from the page", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    act(() => hook.result.current.editing.cancel());
    expect(hook.result.current.structure.open).toBe(false);
    act(() => hook.result.current.structure.edit());
    expect(JSON.parse(hook.result.current.structure.text)).toEqual(listOf(cell()));
    expect(hook.commit).not.toHaveBeenCalled();
  });

  it("refuses to commit a text whose permission went away", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    hook.rerender({ ...hook.initialProps, canEdit: false });
    let outcome;
    act(() => {
      outcome = hook.result.current.structure.save();
    });
    expect(outcome).toBe("refused");
    expect(hook.commit).not.toHaveBeenCalled();
  });

  it("gives a copy of the shown view what the text changed", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    expect(hook.result.current.structure.shownTrees.viewModels.pages["demo"]?.["default"]).toEqual(EMPTY);
  });

  it.each<[string, Partial<Props>, unknown]>([
    ["everyone", { target: "base" }, { viewModels: { pages: { demo: { "default-copy": EMPTY } } } }],
    [
      "the person",
      { target: "user" },
      { userViewModels: { pages: { demo: { templates: { "default-copy": EMPTY } } } } },
    ],
    [
      "a role",
      { target: { role: "qa" }, roles: ["qa"] },
      { viewModels: { roles: { qa: { pages: { demo: { templates: { "default-copy": EMPTY } } } } } } },
    ],
  ])("saves what the text changed as a new view, and shares it: for %s", (_who, props, saved) => {
    const hook = setup(props);
    editAs(hook, EMPTY);
    act(() => hook.result.current.views.openShare());
    expect(JSON.parse(hook.result.current.views.panel?.text ?? "")).toMatchObject({ template: EMPTY });
    act(() => hook.result.current.views.openSaveAs());
    act(() => hook.result.current.views.submit());
    expect(hook.commit).toHaveBeenCalledTimes(1);
    expect(hook.commit.mock.calls[0]?.[0]).toMatchObject(saved as object);
  });

  it("drops the text with its session also when the next session follows at once", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    act(() => {
      hook.result.current.editing.cancel();
      hook.result.current.editing.startEditing();
    });
    expect(hook.result.current.editing.editing).toBe(true);
    expect(hook.result.current.structure.pendingChanges).toBe(0);
    expect(JSON.parse(hook.result.current.structure.text)).toEqual(listOf(cell()));
  });

  it("does not save over a page that was changed after the text was begun", () => {
    const hook = setup();
    editAs(hook, listOf(cell({ id: "renamed" })));
    const { viewModels, userViewModels } = treesWithCounter();
    const more = listOf(cell(), cell({ id: "custom-9" }));
    hook.rerender({
      ...hook.initialProps,
      trees: { viewModels: { ...viewModels, pages: { demo: { default: more } } }, userViewModels },
    });
    expect(hook.result.current.structure.problem).toEqual({ kind: "page-changed" });
    act(() => hook.result.current.structure.change(JSON.stringify(EMPTY)));
    expect(hook.result.current.structure.problem).toEqual({ kind: "page-changed" });
    let outcome;
    act(() => {
      outcome = hook.result.current.structure.save();
    });
    expect(outcome).toBe("invalid");
    expect(hook.commit).not.toHaveBeenCalled();
    // Without it, the next text starts from the page as it is now.
    act(() => hook.result.current.structure.goBack());
    act(() => hook.result.current.structure.show());
    expect(JSON.parse(hook.result.current.structure.text)).toEqual(more);
    expect(hook.result.current.structure.problem).toBeUndefined();
  });

  it("closes the widget editor when the text is shown", () => {
    const { result } = setup();
    act(() => result.current.editing.startEditing());
    act(() => result.current.editing.selectCell("custom-1"));
    expect(result.current.editing.editingCell).toBeDefined();
    act(() => result.current.structure.show());
    expect(result.current.editing.editingCell).toBeUndefined();
  });

  it("takes the builder's own templates along with a cell the text leaves out", () => {
    const hook = setup();
    editAs(hook, EMPTY);
    act(() => void hook.result.current.structure.save());
    expect(hook.commit.mock.calls[0]?.[0]).toMatchObject({ viewModels: { widgets: { custom: {} } } });
    expect(JSON.stringify(hook.commit.mock.calls[0]?.[0])).not.toContain("custom-1");
  });
});

describe("usePageStructure — a text the page cannot take", () => {
  it.each([
    ["no JSON", "{ nope", "not-json"],
    ["a layout its engine refuses", { engine: "list", cells: "nope" }, "invalid-layout"],
    ["an engine nobody registered", { engine: "nowhere", cells: [] }, "invalid-layout"],
    ["another engine than the page's", { engine: "grid", cells: [] }, "other-engine"],
    ["a widget nobody registered", listOf(cell({ widget: "nothing" })), "broken-cell"],
    ["a template that is not there", listOf(cell({ model: "widgets.nowhere" })), "broken-cell"],
    ["a cell id twice", listOf(cell(), cell()), "broken-cell"],
    ["a word the layout has no place for", { ...listOf(cell()), gapp: 3 }, "unknown-key"],
  ])("says why, and saves nothing: %s", (_what, text, kind) => {
    const hook = setup();
    editAs(hook, text);
    expect(hook.result.current.structure.problem?.kind).toBe(kind);
    // It is unsaved work all the same: leaving asks first.
    expect(hook.result.current.structure.pendingChanges).toBe(1);
    let outcome;
    act(() => {
      outcome = hook.result.current.structure.save();
    });
    expect(outcome).toBe("invalid");
    expect(hook.commit).not.toHaveBeenCalled();
    expect(hook.result.current.structure.open).toBe(true);
  });

  it("names the word that would be lost by where it stands", () => {
    const hook = setup();
    editAs(hook, listOf(cell(), { ...cell({ id: "two" }), class: "w-1/2" }));
    expect(hook.result.current.structure.problem).toEqual({ kind: "unknown-key", key: "cells[1].class" });
  });

  it("refuses what the layout's engine finds fault with — and lets a fault that was there before stay", () => {
    const hook = setup({ engine: strictEngine });
    editAs(hook, EMPTY);
    expect(hook.result.current.structure.problem).toEqual({ kind: "invalid-layout", detail: "the list is empty" });

    const { viewModels, userViewModels } = treesWithCounter();
    const faulty = cell({ id: "faulty" });
    const trees = {
      viewModels: { ...viewModels, pages: { demo: { default: listOf(cell(), faulty) } } },
      userViewModels,
    };
    const before = setup({ engine: strictEngine, trees });
    editAs(before, listOf(faulty));
    expect(before.result.current.structure.problem).toBeUndefined();
    expect(before.result.current.structure.pendingChanges).toBe(1);
  });

  it("goes back without it", () => {
    const hook = setup();
    editAs(hook, "{ nope");
    act(() => hook.result.current.structure.goBack());
    expect(hook.result.current.structure.open).toBe(false);
    expect(hook.result.current.structure.pendingChanges).toBe(0);
    expect(hook.result.current.editing.cells).toHaveLength(1);
  });

  it("lets a cell that was broken before stay as it is", () => {
    const { viewModels, userViewModels } = treesWithCounter();
    const gone = cell({ id: "gone", widget: "nothing" });
    const trees = {
      viewModels: { ...viewModels, pages: { demo: { default: listOf(cell(), gone) } } },
      userViewModels,
    };
    const hook = setup({ trees });
    editAs(hook, listOf(gone));
    expect(hook.result.current.structure.problem).toBeUndefined();
    expect(hook.result.current.structure.pendingChanges).toBe(1);
  });
});

describe("usePageStructure — where the text's change goes", () => {
  it("with the user's target, into a view of their own; the shared page stays as it was", () => {
    const hook = setup({ target: "user" });
    editAs(hook, EMPTY);
    act(() => void hook.result.current.structure.save());
    expect(hook.commit.mock.calls[0]?.[0]).toMatchObject({
      viewModels: { pages: { demo: { default: listOf(cell()) } } },
      userViewModels: { pages: { demo: { view: "my-own", templates: { "my-own": EMPTY } } } },
    });
  });

  it("with a role's target, into the role's own view", () => {
    const hook = setup({ target: { role: "admin" } });
    editAs(hook, EMPTY);
    act(() => void hook.result.current.structure.save());
    expect(hook.commit.mock.calls[0]?.[0]).toMatchObject({
      viewModels: {
        pages: { demo: { default: listOf(cell()) } },
        roles: { admin: { pages: { demo: { view: "admin", templates: { admin: EMPTY } } } } },
      },
    });
  });

  // doc/ADR/0019-security.md, finding 1: a template written to SHOW a value must not become one that WRITES it.
  it("keeps a user's own view to the page's cells: another widget over a template of the page is refused", () => {
    const own = setup({ target: "user" });
    editAs(own, listOf(cell({ widget: "dial" })));
    expect(own.result.current.structure.problem).toEqual({ kind: "foreign-cell", cell: "custom-1" });
  });

  it("lets a user put back a cell of the page that a view of theirs left out", () => {
    const trees = treesWithCounter();
    const without: EditableTrees = {
      ...trees,
      userViewModels: { pages: { demo: { view: "mine", templates: { mine: EMPTY } } } },
    };
    const hook = setup({ target: "user", trees: without });
    editAs(hook, listOf(cell()));
    expect(hook.result.current.structure.problem).toBeUndefined();
    expect(hook.result.current.structure.pendingChanges).toBe(1);
  });

  // A role's settings for a cell, and the template it was given, are found by the cell's id: another id would shed them.
  it.each([
    ["under another id", cell({ id: "again" })],
    ["over another template of its model", cell({ template: "other" })],
    ["over another model", cell({ model: "widgets.custom.custom-2" })],
  ])("keeps a user's own view to the page's cells as they are: %s", (_what, changed) => {
    const hook = setup({ target: "user" });
    editAs(hook, listOf(changed));
    expect(hook.result.current.structure.problem).toEqual({ kind: "foreign-cell", cell: changed.id });
  });

  it("does not let a user take a cell out of its container onto the page, nor back in under the page's name", () => {
    const trees = treesWithBoxedCounter();
    const boxed = cell({ id: "custom-2", widget: "box", model: "widgets.custom.custom-2" });
    const page = setup({ target: "user", trees });
    editAs(page, listOf(boxed, cell()));
    expect(page.result.current.structure.problem).toEqual({ kind: "foreign-cell", cell: "custom-1" });

    const inside = setup({ target: "user", trees, at: "custom-2" });
    editAs(inside, listOf(cell(), boxed));
    expect(inside.result.current.structure.problem).toEqual({ kind: "foreign-cell", cell: "custom-2" });
  });

  it("takes a left-out cell's own settings with it — the page's, and one's inside a container under its chain", () => {
    const own = { settings: { default: { label: "Mine" } } };
    const onPage = setup({
      target: "user",
      trees: { ...treesWithCounter(), userViewModels: { pages: { demo: { cells: { "custom-1": own } } } } },
    });
    editAs(onPage, EMPTY);
    act(() => void onPage.result.current.structure.save());
    expect(JSON.stringify(committed(onPage)?.userViewModels)).not.toContain("Mine");

    const inside = setup({
      target: "user",
      at: "custom-2",
      trees: {
        ...treesWithBoxedCounter(),
        userViewModels: { pages: { demo: { cells: { "custom-2/custom-1": own } } } },
      },
    });
    editAs(inside, EMPTY);
    act(() => void inside.result.current.structure.save());
    const saved = committed(inside)?.userViewModels;
    expect(JSON.stringify(saved)).not.toContain("Mine");
    // The layout inside the container is the person's own view's; the shared template is as it was.
    expect(saved?.pages?.["demo"]?.viewCells?.["my-own"]).toEqual({
      "custom-2": { settings: { default: { content: EMPTY } } },
    });
    expect(committed(inside)?.viewModels).toEqual(treesWithBoxedCounter().viewModels);
  });

  it("does not hold whoever edits the shared page to its cells", () => {
    const shared = setup();
    editAs(shared, listOf(cell({ id: "one" }), cell({ id: "two" })));
    expect(shared.result.current.structure.problem).toBeUndefined();
  });
});
