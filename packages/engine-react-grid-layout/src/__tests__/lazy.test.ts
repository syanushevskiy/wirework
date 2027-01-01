/**
 * The lazy entry (doc/ADR/0018-lazy-widgets.md): everything an application asks of the engine before a page is drawn
 * works without react-grid-layout, and the loader brings the renderer with it. One value import of the library in rules.ts,
 * or in anything it reaches, fails here.
 */
import { expect, it, vi } from "vitest";

const asked = vi.hoisted(() => ({ forTheLibrary: false }));
vi.mock("react-grid-layout", (original) => {
  asked.forTheLibrary = true;
  return original();
});
vi.mock("react-grid-layout/core", (original) => {
  asked.forTheLibrary = true;
  return original();
});

it("needs no library until the renderer is asked for, and has it then", async () => {
  const {
    reactGridLayoutEngine: engine,
    reactGridLayoutRules: rules,
    loadGridLayoutView: load,
  } = await import("../lazy");
  const page = engine.appendCell(engine.empty(), { id: "a", widget: "w", model: "widgets.a", template: "default" });
  expect(engine.template.parse(page)).toEqual(page);
  expect(engine.validate?.(page)).toEqual([]);
  expect(rules.places?.(page).cells).toHaveLength(1);
  expect(asked.forTheLibrary).toBe(false);

  expect(typeof (await load()).default).toBe("function");
  expect(asked.forTheLibrary).toBe(true);
});
