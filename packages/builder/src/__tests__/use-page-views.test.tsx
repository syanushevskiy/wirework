/**
 * usePageViews — the list of a page's views and what a user does with them:
 * choosing one (no permission needed, overlay on), Save as / Import where
 * the edit target says, Rename and Delete of their own only, Share as a
 * file; every refusal a code on the panel, every write through `commit`.
 */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { EditLock } from "../locks";
import type { Commit, EditableTrees } from "../use-commit";
import type { EditTarget } from "../page-edits";
import { usePageViews } from "../use-page-views";
import {
  box,
  counter,
  enginesWith,
  listEngine,
  registryWith,
  treesWithBoxedCounter,
  treesWithCounter,
} from "./fixtures";

interface Props {
  editLock: EditLock | undefined;
  target: EditTarget;
  roles?: readonly string[] | undefined;
  shown: string | undefined;
  trees: EditableTrees;
}

const compact = { engine: "list", cells: [] };

/** The page "demo": the counter's default, a prebuilt "compact", and the user's "mine", shown. */
const treesWithViews = (): EditableTrees => {
  const trees = treesWithCounter();
  trees.viewModels.pages["demo"] = { ...trees.viewModels.pages["demo"], compact };
  trees.userViewModels = { pages: { demo: { view: "mine", templates: { mine: compact } } } };
  return trees;
};

function setup(overrides: Partial<Props> = {}) {
  const commit = vi.fn<Commit>();
  const cancelEditing = vi.fn();
  const initialProps: Props = {
    editLock: undefined,
    target: "user",
    shown: "mine",
    trees: treesWithViews(),
    ...overrides,
  };
  const registry = registryWith(counter, box);
  const layoutEngines = enginesWith(listEngine);
  const hook = renderHook(
    (props: Props) => usePageViews({ commit, registry, layoutEngines, page: "demo", cancelEditing, ...props }),
    { initialProps },
  );
  return { commit, cancelEditing, initialProps, ...hook };
}

const committedUser = (commit: ReturnType<typeof vi.fn<Commit>>) => {
  const change = commit.mock.calls[0]?.[0];
  return change && "userViewModels" in change ? change.userViewModels.pages?.["demo"] : undefined;
};

describe("usePageViews — the list", () => {
  it("lists prebuilt views and the user's own, and knows which is shown", () => {
    const { result } = setup();
    expect(result.current.views).toEqual([
      { name: "default", kind: "base" },
      { name: "compact", kind: "base" },
      { name: "mine", kind: "user" },
    ]);
    expect(result.current.shown).toEqual({ name: "mine", kind: "user" });
    expect(result.current.viewsLock).toBeUndefined();
    expect(result.current.canRename).toBe(true);
    expect(result.current.canShare).toBe(true);
  });

  it("locks the choice while the overlay is off, and when the page has no views", () => {
    expect(setup({ target: "base" }).result.current.viewsLock).toBe("overlay-off");
    const trees = treesWithCounter();
    trees.viewModels.pages = {};
    expect(setup({ trees, shown: undefined }).result.current.viewsLock).toBe("no-page");
  });

  it("chooses a view without any permission, ending an open session", () => {
    const { result, commit, cancelEditing } = setup({ editLock: "permission", shown: "compact" });
    expect(result.current.canManage).toBe(false);
    act(() => result.current.select("compact"));
    expect(cancelEditing).toHaveBeenCalledTimes(1);
    expect(committedUser(commit)).toMatchObject({ view: "compact" });
  });

  it("chooses nothing while the overlay is off", () => {
    const { result, commit } = setup({ target: "base" });
    act(() => result.current.select("compact"));
    expect(commit).not.toHaveBeenCalled();
  });
});

describe("usePageViews — for a ROLE (doc/ADR/0012-roles.md)", () => {
  const admin = { engine: "list", cells: [] };
  /** The admin's own "admin" view, chosen by the admin; the user holds qa and admin. */
  const treesWithRole = (): EditableTrees => {
    const trees = treesWithViews();
    trees.viewModels.roles = { admin: { pages: { demo: { view: "admin", templates: { admin } } } } };
    return trees;
  };
  const committedRole = (commit: ReturnType<typeof vi.fn<Commit>>) => {
    const change = commit.mock.calls[0]?.[0];
    return change && "viewModels" in change ? change.viewModels.roles?.["admin"]?.pages?.["demo"] : undefined;
  };

  it("lists the held roles' templates as the role's, prebuilt for them — and the user never renames them", () => {
    const { result } = setup({ trees: treesWithRole(), roles: ["qa", "admin"], shown: "admin" });
    expect(result.current.views).toEqual([
      { name: "default", kind: "base" },
      { name: "compact", kind: "base" },
      { name: "admin", kind: "role", role: "admin" },
      { name: "mine", kind: "user" },
    ]);
    expect(result.current.shown).toEqual({ name: "admin", kind: "role", role: "admin" });
    expect(result.current.canRename).toBe(false);
    expect(result.current.canShare).toBe(true);
  });

  it("editing for the role: choosing a view sets the role's, Save as makes the role's own, Rename and Delete work on it", () => {
    const { result, commit } = setup({
      trees: treesWithRole(),
      target: { role: "admin" },
      roles: ["admin"],
      shown: "admin",
    });
    expect(result.current.viewsLock).toBeUndefined();
    expect(result.current.canRename).toBe(true);
    act(() => result.current.select("compact"));
    expect(committedRole(commit)).toMatchObject({ view: "compact" });

    commit.mockClear();
    expect(result.current.done).toBeUndefined();
    act(() => result.current.openSaveAs());
    act(() => result.current.setName("wide"));
    act(() => result.current.submit());
    expect(committedRole(commit)).toEqual({ view: "wide", templates: { admin, wide: admin } });
    // What succeeded, to confirm it — once per success.
    expect(result.current.done).toEqual({ kind: "save-as", name: "wide", seq: 1 });

    commit.mockClear();
    act(() => result.current.remove());
    expect(committedRole(commit)).toEqual({ templates: {} });
    expect(result.current.done).toEqual({ kind: "delete", name: "admin", seq: 2 });
    // The user's overlay is never touched when editing for a role.
    const { userViewModels } = treesWithRole();
    expect(
      commit.mock.calls.every(
        ([change]) =>
          !("userViewModels" in change) || JSON.stringify(change.userViewModels) === JSON.stringify(userViewModels),
      ),
    ).toBe(true);
  });

  it("a prebuilt view shown for the role is not the role's to rename", () => {
    const { result } = setup({ trees: treesWithRole(), target: { role: "admin" }, roles: ["admin"], shown: "compact" });
    expect(result.current.canRename).toBe(false);
    expect(result.current.canRemove).toBe(false);
  });
});

describe("usePageViews — Save as", () => {
  it("copies the shown view under the typed name as the user's own, and shows it", () => {
    const { result, commit } = setup({ shown: "compact" });
    act(() => result.current.openSaveAs());
    expect(result.current.panel).toEqual({ kind: "save-as", name: "compact-copy", text: "" });
    act(() => result.current.setName("tight"));
    act(() => result.current.submit());
    expect(result.current.panel).toBeUndefined();
    expect(committedUser(commit)).toEqual({ view: "tight", templates: { mine: compact, tight: compact } });
  });

  it("makes a PREBUILT view when the target is the shared page", () => {
    const { result, commit } = setup({ target: "base", shown: "default" });
    act(() => result.current.openSaveAs());
    act(() => result.current.setName("team-wide"));
    act(() => result.current.submit());
    const change = commit.mock.calls[0]?.[0];
    expect(change && "viewModels" in change ? Object.keys(change.viewModels.pages["demo"] ?? {}) : []).toEqual([
      "default",
      "compact",
      "team-wide",
    ]);
  });

  it("refuses a name a view of either kind has, an empty one and a dotted one — and keeps the panel open", () => {
    const { result, commit } = setup();
    act(() => result.current.openSaveAs());
    act(() => result.current.setName("compact"));
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toEqual({ kind: "name-taken", name: "compact" });
    act(() => result.current.setName(" "));
    expect(result.current.panel?.problem).toBeUndefined();
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toEqual({ kind: "empty-name" });
    act(() => result.current.setName("v1.0"));
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toEqual({ kind: "dotted-name" });
    expect(commit).not.toHaveBeenCalled();
  });

  it("does not open without the permission", () => {
    const { result } = setup({ editLock: "loading" });
    act(() => result.current.openSaveAs());
    expect(result.current.panel).toBeUndefined();
  });
});

describe("usePageViews — Rename and Delete", () => {
  it("renames the user's shown view", () => {
    const { result, commit } = setup();
    act(() => result.current.openRename());
    expect(result.current.panel).toMatchObject({ kind: "rename", name: "mine" });
    act(() => result.current.setName("kept"));
    act(() => result.current.submit());
    expect(committedUser(commit)).toEqual({ view: "kept", templates: { kept: compact } });
  });

  it("never renames or deletes a prebuilt view", () => {
    const { result, commit } = setup({ shown: "compact" });
    expect(result.current.canRename).toBe(false);
    expect(result.current.canRemove).toBe(false);
    act(() => result.current.openRename());
    expect(result.current.panel).toBeUndefined();
    act(() => result.current.remove());
    expect(commit).not.toHaveBeenCalled();
  });

  it("deletes the user's shown view, so the page goes back to its default", () => {
    const { result, commit, cancelEditing } = setup();
    act(() => result.current.remove());
    expect(cancelEditing).toHaveBeenCalledTimes(1);
    expect(committedUser(commit)).toEqual({ templates: {} });
  });
});

describe("usePageViews — Share and Import", () => {
  it("shares the shown view as a file, whatever its kind", () => {
    const { result } = setup({ shown: "compact" });
    act(() => result.current.openShare());
    expect(result.current.panel?.kind).toBe("share");
    expect(JSON.parse(result.current.panel?.text ?? "")).toEqual({
      kind: "wirework-page-view",
      version: 1,
      page: "demo",
      name: "compact",
      template: compact,
    });
    act(() => result.current.submit());
    expect(result.current.panel).toBeUndefined();
  });

  it("imports a file as a new view under the file's name, or the typed one", () => {
    const { result, commit } = setup({ shown: "compact" });
    act(() => result.current.openShare());
    const text = result.current.panel?.text ?? "";
    act(() => result.current.openImport());
    act(() => result.current.setText(text));
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toEqual({ kind: "name-taken", name: "compact" });
    act(() => result.current.setName("pasted"));
    act(() => result.current.submit());
    expect(result.current.panel).toBeUndefined();
    expect(committedUser(commit)).toEqual({ view: "pasted", templates: { mine: compact, pasted: compact } });
  });

  it("refuses a file that is not a view, one for another page, and one its engine rejects", () => {
    const { result, commit } = setup();
    act(() => result.current.openImport());
    act(() => result.current.setText("not json"));
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toMatchObject({ kind: "not-a-view" });
    act(() =>
      result.current.setText(
        JSON.stringify({ kind: "wirework-page-view", version: 1, page: "other", name: "x", template: compact }),
      ),
    );
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toEqual({ kind: "other-page", page: "other" });
    act(() =>
      result.current.setText(
        JSON.stringify({
          kind: "wirework-page-view",
          version: 1,
          page: "demo",
          name: "x",
          template: { engine: "nope" },
        }),
      ),
    );
    act(() => result.current.submit());
    expect(result.current.panel?.problem).toMatchObject({ kind: "invalid-template" });
    expect(commit).not.toHaveBeenCalled();
  });
});

describe("usePageViews — a shared view carries the layouts inside its containers (doc/ADR/0006-page-views.md)", () => {
  const inside = { engine: "list", cells: [] };
  const held = { "custom-2": { settings: { default: { content: inside } } } };
  /** The page with a box, and the user's "mine": the page's layout as it is, the box emptied — and a title of their own. */
  const treesWithBox = (): EditableTrees => {
    const trees = treesWithBoxedCounter();
    const boxed = trees.viewModels.pages["demo"]?.["default"];
    if (boxed === undefined) throw new Error("no page");
    trees.userViewModels = {
      pages: {
        demo: {
          view: "mine",
          templates: { mine: boxed },
          cells: { "custom-2": { settings: { default: { title: "Mine" } } } },
          viewCells: { mine: held },
        },
      },
    };
    return trees;
  };
  const shared = (result: { current: ReturnType<typeof usePageViews> }): string => {
    act(() => result.current.openShare());
    return result.current.panel?.text ?? "";
  };
  /** The file of "mine" with its `cells` replaced: what somebody else may have written into it. */
  const tampered = (cells: unknown): string => {
    const { result } = setup({ trees: treesWithBox() });
    return JSON.stringify({ ...(JSON.parse(shared(result)) as object), cells });
  };
  const importing = (text: string, overrides: Partial<Props> = {}) => {
    const hook = setup({ trees: treesWithBox(), ...overrides });
    act(() => hook.result.current.openImport());
    act(() => hook.result.current.setText(text));
    act(() => hook.result.current.setName("pasted"));
    act(() => hook.result.current.submit());
    return hook;
  };

  it("shares the layouts the view has inside its containers — and none of the user's settings", () => {
    const { result } = setup({ trees: treesWithBox() });
    const file = JSON.parse(shared(result)) as Record<string, unknown>;
    expect(file["cells"]).toEqual(held);
    expect(JSON.stringify(file)).not.toContain("Mine");
    // A view with nothing of its own inside its containers says nothing of them.
    const plain = setup({ trees: treesWithBox(), shown: "default" });
    expect(JSON.parse(shared(plain.result))).not.toHaveProperty("cells");
  });

  it("imports them with the view: the new view shows its containers as the shared one did", () => {
    const { result } = setup({ trees: treesWithBox() });
    const { commit, result: imported } = importing(shared(result));
    expect(imported.current.panel).toBeUndefined();
    expect(committedUser(commit)).toMatchObject({
      view: "pasted",
      templates: { pasted: { engine: "list" } },
      viewCells: { mine: held, pasted: held },
      // What the user set for every view is theirs, and untouched.
      cells: { "custom-2": { settings: { default: { title: "Mine" } } } },
    });
  });

  it("imports them for a role, into the role's own view", () => {
    const { result } = setup({ trees: treesWithBox() });
    const { commit } = importing(shared(result), { target: { role: "admin" }, roles: ["admin"], shown: "default" });
    const change = commit.mock.calls[0]?.[0];
    const role = change && "viewModels" in change ? change.viewModels.roles?.["admin"]?.pages?.["demo"] : undefined;
    expect(role).toMatchObject({ view: "pasted", viewCells: { pasted: held } });
  });

  it("refuses a file whose cells hold more than layouts: a widget template chosen, a setting, wiring", () => {
    const chosen = importing(tampered({ "custom-2": { view: "loud", ...held["custom-2"] } }));
    expect(chosen.result.current.panel?.problem).toEqual({ kind: "not-a-layout", detail: "custom-2: view" });
    const titled = importing(tampered({ "custom-2": { settings: { default: { content: inside, title: "Theirs" } } } }));
    expect(titled.result.current.panel?.problem).toEqual({
      kind: "not-a-layout",
      detail: "custom-2: settings.default.title",
    });
    const wired = importing(tampered({ "custom-2": { settings: { default: { inputs: { value: "app.user" } } } } }));
    expect(wired.result.current.panel?.problem).toMatchObject({ kind: "not-a-view" });
    for (const { commit } of [chosen, titled, wired]) expect(commit).not.toHaveBeenCalled();
  });

  it("refuses a layout inside a container that its engine does not accept", () => {
    const { result, commit } = importing(
      tampered({ "custom-2": { settings: { default: { content: { engine: "x" } } } } }),
    );
    expect(result.current.panel?.problem).toMatchObject({
      kind: "invalid-template",
      detail: expect.stringMatching(/^custom-2: content: unknown layout engine "x"/) as unknown,
    });
    expect(commit).not.toHaveBeenCalled();
  });

  it("leaves out what names no container of the view, and imports the rest", () => {
    const { commit } = importing(tampered({ ...held, gone: { settings: { default: { content: inside } } } }));
    expect(committedUser(commit)?.viewCells?.["pasted"]).toEqual(held);
  });

  it("does not make a view for everyone out of a file with layouts inside containers — it says which, and why", () => {
    const { result } = setup({ trees: treesWithBox() });
    const text = shared(result);
    const everyone = importing(text, { target: "base", shown: "default" });
    expect(everyone.result.current.panel?.problem).toEqual({ kind: "inner-layouts", containers: ["custom-2"] });
    expect(everyone.commit).not.toHaveBeenCalled();
    // The same view without them is a prebuilt view like any other.
    const { cells: _inside, ...alone } = JSON.parse(text) as Record<string, unknown>;
    const plain = importing(JSON.stringify(alone), { target: "base", shown: "default" });
    expect(plain.result.current.panel).toBeUndefined();
    expect(plain.commit).toHaveBeenCalledTimes(1);
  });
});
