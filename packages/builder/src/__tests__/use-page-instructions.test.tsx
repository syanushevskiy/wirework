/**
 * usePageInstructions — the instructions for an AI agent that is to change
 * the page on screen: gated like Export, made only while their panel is
 * open, the page's own widgets in full unless all are asked for.
 */
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createActions, createAppearances, createPredicates, describeCatalog, pageFile } from "@wirework/engine";
import type { EditLock } from "../locks";
import { usePageInstructions } from "../use-page-instructions";
import { box, counter, dial, enginesWith, listEngine, registryWith, treesWithCounter } from "./fixtures";

const registry = registryWith(counter, dial, box);
const layoutEngines = enginesWith(listEngine);
const catalog = describeCatalog({
  registry,
  layoutEngines,
  actions: createActions(),
  predicates: createPredicates(),
  appearances: createAppearances(),
});
const file = pageFile({ viewModels: treesWithCounter().viewModels, registry, layoutEngines }, "demo");

function setup(editLock?: EditLock, { noFile = false } = {}) {
  const save = vi.fn();
  const asked = vi.fn(() => catalog);
  const hook = renderHook(() =>
    usePageInstructions({
      catalog: asked,
      file: noFile ? undefined : file,
      editLock,
      handBack: "Bring it back under Import.",
      save,
    }),
  );
  return { save, asked, ...hook };
}

describe("usePageInstructions", () => {
  it("makes nothing until its panel is opened, then the instructions for this page", () => {
    const { result, asked } = setup();
    expect(result.current.canExport).toBe(true);
    expect(result.current.panel).toBeUndefined();
    // The registries are not read for a menu nobody opened.
    expect(asked).not.toHaveBeenCalled();
    act(() => result.current.open());
    expect(asked).toHaveBeenCalledTimes(1);
    const panel = result.current.panel;
    expect(panel?.fileName).toBe("demo.ai-instructions.md");
    expect(panel?.all).toBe(false);
    const text = panel?.text ?? "";
    // The page's own widget in full, the others by name, the way back in the caller's words, the page itself.
    expect(text.includes("### `counter`")).toBe(true);
    expect(text.includes("### Other widgets")).toBe(true);
    expect(text.includes("### `dial`")).toBe(false);
    expect(text.includes("Bring it back under Import.")).toBe(true);
    expect(text.includes("## The page to change: `demo`")).toBe(true);
    expect(text.includes('"widgets.custom.custom-1"')).toBe(true);
  });

  it("says which view is on screen when it is told", () => {
    const hook = renderHook(() =>
      usePageInstructions({
        catalog: () => catalog,
        file,
        editLock: undefined,
        handBack: "Bring it back under Import.",
        shown: { name: "default", kind: "base" },
      }),
    );
    act(() => hook.result.current.open());
    expect(hook.result.current.panel?.text.includes("Whoever asks is looking at the view `default`")).toBe(true);
    // Not told, the text says nothing of it.
    const { result } = setup();
    act(() => result.current.open());
    expect(result.current.panel?.text.includes("Whoever asks is looking")).toBe(false);
  });

  it("describes every widget when asked", () => {
    const { result } = setup();
    act(() => result.current.open());
    act(() => result.current.showAll(true));
    expect(result.current.panel?.all).toBe(true);
    expect(result.current.panel?.text.includes("### `dial`")).toBe(true);
    expect(result.current.panel?.text.includes("### Other widgets")).toBe(false);
  });

  it("hands the text to the browser as a Markdown file, and closes", () => {
    const { result, save } = setup();
    act(() => result.current.download());
    expect(save).not.toHaveBeenCalled();
    act(() => result.current.open());
    act(() => result.current.download());
    expect(save).toHaveBeenCalledWith("demo.ai-instructions.md", result.current.panel?.text, "text/markdown");
    act(() => result.current.close());
    expect(result.current.panel).toBeUndefined();
  });

  it("is not offered to whoever may not change pages, nor for a page that has no file", () => {
    const locked = setup("permission");
    expect(locked.result.current.canExport).toBe(false);
    act(() => locked.result.current.open());
    expect(locked.result.current.panel).toBeUndefined();
    expect(setup(undefined, { noFile: true }).result.current.canExport).toBe(false);
  });
});
