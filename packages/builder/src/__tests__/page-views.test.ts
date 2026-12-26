/**
 * Page views as pure functions: the list derives a view's kind from where
 * it lives, a name is checked against both kinds, and a view file round-trips
 * through the registered engine.
 */
import { describe, expect, it } from "vitest";
import {
  exportPageView,
  freeTemplateName,
  pageViewFile,
  pageViews,
  parsePageViewFile,
  templateNameProblem,
} from "../page-views";
import type { EditableTrees } from "../use-commit";
import { createMigrations, defineMigration, renameWidget } from "@wirework/engine";
import { counter, enginesWith, listEngine, registryWith, treesWithCounter } from "./fixtures";

const engines = enginesWith(listEngine);
const compact = { engine: "list", cells: [] };

const treesWithViews = (): EditableTrees => {
  const trees = treesWithCounter();
  trees.viewModels.pages["demo"] = { ...trees.viewModels.pages["demo"], compact };
  trees.userViewModels = { pages: { demo: { view: "mine", templates: { mine: compact, compact } } } };
  return trees;
};

describe("pageViews", () => {
  it("lists prebuilt views first, then the user's own; a user view with a prebuilt name shadows it", () => {
    expect(pageViews(treesWithViews(), "demo")).toEqual([
      { name: "default", kind: "base" },
      { name: "mine", kind: "user" },
      { name: "compact", kind: "user" },
    ]);
    expect(pageViews(treesWithCounter(), "nope")).toEqual([]);
  });

  it("lists each held role's templates after the prebuilt ones, in the roles' order, shadowed by later layers", () => {
    const trees = treesWithViews();
    trees.viewModels.roles = {
      admin: { pages: { demo: { templates: { admin: compact, compact } } } },
      "wirework-admin": { pages: { demo: { templates: { admin: compact, mine: compact } } } },
      ops: { pages: { demo: { templates: { ops: compact } } } },
    };
    expect(pageViews(trees, "demo", ["admin", "wirework-admin"])).toEqual([
      { name: "default", kind: "base" },
      { name: "admin", kind: "role", role: "wirework-admin" },
      { name: "mine", kind: "user" },
      { name: "compact", kind: "user" },
    ]);
    expect(pageViews(trees, "demo", ["ops"]).map((view) => view.name)).toEqual(["default", "ops", "mine", "compact"]);
  });
});

describe("freeTemplateName / templateNameProblem", () => {
  it("keeps the wanted name when free and numbers it from 2 when taken", () => {
    expect(freeTemplateName("my-own", ["default"])).toBe("my-own");
    expect(freeTemplateName("my-own", ["my-own"])).toBe("my-own-2");
    expect(freeTemplateName("my-own", ["my-own", "my-own-2"])).toBe("my-own-3");
  });

  it("refuses an empty, a dotted and a taken name, and accepts the rest", () => {
    expect(templateNameProblem("  ", [])).toEqual({ kind: "empty-name" });
    expect(templateNameProblem("v1.0", [])).toEqual({ kind: "dotted-name" });
    expect(templateNameProblem("default", ["default"])).toEqual({ kind: "name-taken", name: "default" });
    expect(templateNameProblem("My compact view", ["default"])).toBeUndefined();
  });
});

describe("the view file", () => {
  it("round-trips through export and parse, keeping the template the engine validated", () => {
    const text = exportPageView(pageViewFile("demo", "compact", compact));
    expect(text).toContain('"kind": "wirework-page-view"');
    expect(parsePageViewFile(text, engines)).toEqual({ file: pageViewFile("demo", "compact", compact) });
  });

  it("refuses text that is not a view file, naming what is missing", () => {
    expect(parsePageViewFile("{nope", engines)).toMatchObject({ problem: { kind: "not-a-view" } });
    expect(parsePageViewFile('{"kind":"recipe"}', engines)).toMatchObject({
      problem: { kind: "not-a-view", detail: 'expected a "wirework-page-view" file' },
    });
    expect(parsePageViewFile('{"kind":"wirework-page-view","version":2}', engines)).toMatchObject({
      problem: { kind: "not-a-view", detail: "expected version 1" },
    });
    expect(parsePageViewFile('{"kind":"wirework-page-view","version":1,"name":"x"}', engines)).toMatchObject({
      problem: { kind: "not-a-view", detail: "no page" },
    });
  });

  it("carries the layouts inside the view's containers as `cells`, and says nothing of them when there are none", () => {
    const cells = { "box-1": { settings: { default: { content: compact } } } };
    const file = pageViewFile("demo", "mine", compact, undefined, cells);
    expect(file.cells).toEqual(cells);
    expect(parsePageViewFile(exportPageView(file), engines)).toEqual({ file });
    expect(pageViewFile("demo", "mine", compact, undefined, {})).not.toHaveProperty("cells");
    expect(pageViewFile("demo", "mine", compact)).not.toHaveProperty("cells");
  });

  it("refuses `cells` that are not cell entries: wiring, a misspelt key, another shape", () => {
    const withCells = (cells: unknown) => JSON.stringify({ ...pageViewFile("demo", "mine", compact), cells });
    const refusal = { problem: { kind: "not-a-view", detail: expect.stringMatching(/^cells: /) as unknown } };
    // A view never rewires a widget: `inputs`, `on` and `when` are the page's.
    expect(
      parsePageViewFile(withCells({ c1: { settings: { default: { inputs: { value: "app.user" } } } } }), engines),
    ).toMatchObject(refusal);
    expect(parsePageViewFile(withCells({ c1: { on: { changed: [] } } }), engines)).toMatchObject(refusal);
    expect(parsePageViewFile(withCells([1, 2]), engines)).toMatchObject(refusal);
    expect(parsePageViewFile(withCells("card-1"), engines)).toMatchObject(refusal);
  });

  it("refuses a template the registered engine does not accept", () => {
    const unknown = exportPageView(pageViewFile("demo", "x", { engine: "nope" }));
    expect(parsePageViewFile(unknown, engines)).toMatchObject({ problem: { kind: "invalid-template" } });
    const broken = exportPageView(pageViewFile("demo", "x", { engine: "list", cells: "nope" }));
    expect(parsePageViewFile(broken, engines)).toMatchObject({ problem: { kind: "invalid-template" } });
  });

  describe("of another data format (doc/ADR/0017-versioning-and-upgrades.md)", () => {
    const migrations = createMigrations();
    migrations.register(defineMigration({ owner: "app", to: 2, cell: renameWidget("old-counter", "counter") }));
    const door = { migrations, registry: registryWith(counter) };
    const cell = (widget: string) => ({ id: "c1", widget, model: "widgets.counter", template: "default" });
    const layout = (...cells: unknown[]) => ({ engine: "list", cells });
    const old = exportPageView(pageViewFile("demo", "mine", { engine: "list", cells: [cell("old-counter")] }));

    it("says the format it is in when it is shared", () => {
      expect(pageViewFile("demo", "mine", compact, migrations.current()).versions).toEqual({ app: 2 });
      expect(pageViewFile("demo", "mine", compact, {})).not.toHaveProperty("versions");
    });

    it("is brought forward on import when it is older", () => {
      expect(parsePageViewFile(old, engines, door)).toEqual({
        file: pageViewFile("demo", "mine", { engine: "list", cells: [cell("counter")] }, { app: 2 }),
      });
    });

    it("brings the layouts inside its containers forward with it", () => {
      const inside = (widget: string) => ({ box: { settings: { default: { content: layout(cell(widget)) } } } });
      const boxed = layout({ id: "box", widget: "box", model: "widgets.box", template: "default" });
      const file = exportPageView(pageViewFile("demo", "mine", boxed, undefined, inside("old-counter")));
      expect(parsePageViewFile(file, engines, door)).toEqual({
        file: pageViewFile("demo", "mine", boxed, { app: 2 }, inside("counter")),
      });
    });

    it("is refused when it was saved by a newer version — also by a host that knows no formats", () => {
      const newer = JSON.stringify({ ...pageViewFile("demo", "mine", compact), versions: { app: 3 } });
      const refusal = {
        problem: { kind: "not-a-view", detail: expect.stringContaining("saved by a newer version") as unknown },
      };
      expect(parsePageViewFile(newer, engines, door)).toMatchObject(refusal);
      expect(parsePageViewFile(newer, engines)).toMatchObject(refusal);
    });
  });
});
