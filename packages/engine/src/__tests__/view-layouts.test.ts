/**
 * What a view carries of its containers when it travels as a file: the
 * layouts inside them, and nothing beside — narrowed the same way going out
 * and coming back.
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { NO_EVENTS, widgetBindingsSchema, pageViewModelSchema, type AnyWidgetDefinition } from "@wirework/schema";
import { viewLayoutCells } from "../view-layouts";
import { cell, counter, enginesWith, listEngine, registryWith } from "./fixtures";

/** A container: `content` holds a layout, `tabs` a list of items with one each; `title` is a setting like any other. */
const box: AnyWidgetDefinition = {
  type: "box",
  io: { inputs: {} },
  events: NO_EVENTS,
  viewModel: widgetBindingsSchema({ inputs: {} }, NO_EVENTS).extend({
    title: z.string().optional(),
    content: pageViewModelSchema.optional(),
    tabs: z.array(z.object({ key: z.string(), content: pageViewModelSchema.optional() })).optional(),
  }),
  contains: ["content", "tabs"],
  component: () => null,
};

const layout = (cells: unknown[]) => ({ engine: "list", cells });
const boxCell = (id: string) => cell({ id, widget: "box", model: `widgets.${id}` });

/** The page: a box holding a box that holds a counter, and a counter beside them. */
const template = layout([boxCell("box-1"), cell({ id: "count" })]);
const viewModels = {
  pages: { demo: { default: template } },
  widgets: {
    "box-1": { default: { content: layout([boxCell("inner"), cell({ id: "a" })]) } },
    inner: { default: { content: layout([cell({ id: "deep" })]), tabs: [{ key: "t", content: layout([]) }] } },
  },
};
const input = {
  registry: registryWith(counter, box),
  layoutEngines: enginesWith(listEngine),
  viewModels,
  overlays: [],
  page: "demo",
};
const swapped = layout([cell({ id: "a" }), boxCell("inner")]);
const emptied = layout([]);

describe("viewLayoutCells — what a view carries of its containers", () => {
  it("is nothing for a view that holds nothing of its own", () => {
    expect(viewLayoutCells(input, template, undefined)).toEqual({ cells: undefined, beside: [], problems: [] });
    expect(viewLayoutCells(input, template, {})).toEqual({ cells: undefined, beside: [], problems: [] });
  });

  it("keeps the layout inside a container, one inside a container inside it, and a tab's — by their keys", () => {
    const cells = {
      "box-1": { settings: { default: { content: swapped } } },
      "box-1/inner": { settings: { default: { content: emptied, tabs: [{ key: "t", content: swapped }] } } },
    };
    expect(viewLayoutCells(input, template, cells)).toEqual({ cells, beside: [], problems: [] });
  });

  it("finds a container inside a layout the view itself holds — and not one that layout no longer has", () => {
    const without = layout([cell({ id: "a" })]);
    const cells = {
      "box-1": { settings: { default: { content: without } } },
      "box-1/inner": { settings: { default: { content: emptied } } },
    };
    // The view's own copy of box-1 has no "inner" any more: nobody would read what is held for it.
    expect(viewLayoutCells(input, template, cells).cells).toEqual({ "box-1": cells["box-1"] });
  });

  it("reads the chain through the layers below the view: a role's layout inside a container", () => {
    const role = {
      pages: { demo: { cells: { "box-1": { settings: { default: { content: layout([boxCell("added")]) } } } } } },
    };
    const cells = { "box-1/added": { settings: { default: { content: emptied } } } };
    expect(viewLayoutCells(input, template, cells).cells).toBeUndefined();
    expect(viewLayoutCells({ ...input, overlays: [role] }, template, cells).cells).toEqual(cells);
  });

  it("drops what names no cell of the view: a container the layout does not have, a chain too deep", () => {
    const cells = {
      nobody: { settings: { default: { content: emptied } } },
      "box-1/nobody": { settings: { default: { content: emptied } } },
      "box-1/tabs.0.content": { settings: { default: { content: emptied } } },
      "a/b/c/d/e": { settings: { default: { content: emptied } } },
    };
    expect(viewLayoutCells(input, template, cells)).toEqual({ cells: undefined, beside: [], problems: [] });
    // Another view's layout of the page is not this view's: its cells are not found here.
    expect(viewLayoutCells(input, layout([cell({ id: "count" })]), { "box-1": cells.nobody }).cells).toBeUndefined();
  });

  it("leaves out, and names, everything that is no layout inside a container", () => {
    const read = viewLayoutCells(input, template, {
      "box-1": { view: "loud", settings: { default: { content: swapped, title: "Mine" }, other: { title: "x" } } },
      count: { view: "big", settings: { default: { label: "Clicks", content: emptied } } },
    });
    expect(read.cells).toEqual({ "box-1": { settings: { default: { content: swapped } } } });
    expect(read.beside).toEqual([
      "box-1: view",
      "box-1: settings.default.title",
      "box-1: settings.other.title",
      "count: view",
      "count: settings.default.label",
      "count: settings.default.content",
    ]);
    expect(read.problems).toEqual([]);
  });

  it("names a layout its engine refuses, at its place, and keeps it as it was given", () => {
    const outer = { "box-1": { settings: { default: { content: { engine: "nope" } } } } };
    expect(viewLayoutCells(input, template, outer)).toEqual({
      cells: outer,
      beside: [],
      problems: [expect.stringMatching(/^box-1: content: unknown layout engine "nope"/)],
    });
    const inner = {
      "box-1/inner": { settings: { default: { content: "text", tabs: [{ key: "t", content: { engine: "list" } }] } } },
    };
    const read = viewLayoutCells(input, template, inner);
    expect(read.problems).toEqual([
      expect.stringMatching(/^box-1\/inner: content: invalid page template/),
      expect.stringMatching(/^box-1\/inner: tabs\.0\.content: invalid "list" page template/),
    ]);
    expect(read.cells).toEqual(inner);
  });

  it("keeps a layout as its engine validated it: what the engine does not know is gone", () => {
    const extra = { engine: "list", cells: [{ ...cell({ id: "a" }), onclick: "alert(1)" }] };
    const read = viewLayoutCells(input, template, { "box-1": { settings: { default: { content: extra } } } });
    expect(read.cells).toEqual({ "box-1": { settings: { default: { content: layout([cell({ id: "a" })]) } } } });
  });

  it("takes no key for the object's own machinery", () => {
    const cells = JSON.parse('{"__proto__": {"settings": {"default": {"content": {"engine": "list", "cells": []}}}}}');
    expect(viewLayoutCells(input, template, cells as Record<string, never>).cells).toBeUndefined();
  });
});
