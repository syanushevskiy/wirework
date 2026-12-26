import { describe, expect, it } from "vitest";
import {
  draggedTo,
  menuLimits,
  movesOf,
  readState,
  shownWidth,
  startState,
  stateKeyOf,
  stepped,
  toggled,
} from "../menu-width";

/** A menu between 160 and 400 pixels, 56 when collapsed: it collapses under 160, and opens again from 108 — halfway out. */
const limits = menuLimits(160, 400, 56);
const open = (width: number) => ({ width, collapsed: false });

describe("menuLimits — limits a page may have written carelessly", () => {
  it("keeps the least at the rail or over, and the most at the least or over", () => {
    expect(menuLimits(20, 400, 56)).toEqual({ min: 56, max: 400, rail: 56 });
    expect(menuLimits(300, 200, 56)).toEqual({ min: 300, max: 300, rail: 56 });
  });
});

describe("startState — the menu before the user touched it", () => {
  it("is open at the page's width, inside the limits", () => {
    expect(startState(240, limits)).toEqual(open(240));
    expect(startState(900, limits)).toEqual(open(400));
    expect(startState(80, limits)).toEqual(open(160));
  });
});

describe("draggedTo — where a drag leaves the menu", () => {
  it("follows the pointer between the least and the most", () => {
    expect(draggedTo(300, open(240), limits)).toEqual(open(300));
    expect(draggedTo(300.6, open(240), limits)).toEqual(open(301));
  });

  it("never goes past the most", () => {
    expect(draggedTo(401, open(240), limits)).toEqual(open(400));
    expect(draggedTo(2000, open(240), limits)).toEqual(open(400));
  });

  it("collapses an open menu as soon as it would be narrower than its least — keeping the width it had", () => {
    expect(draggedTo(160, open(240), limits)).toEqual(open(160));
    expect(draggedTo(159, open(240), limits)).toEqual({ width: 240, collapsed: true });
    expect(draggedTo(-50, open(240), limits)).toEqual({ width: 240, collapsed: true });
  });

  it("opens a collapsed menu once it is pulled halfway out of the rail, at the least or where the pointer is", () => {
    const collapsed = { width: 240, collapsed: true };
    expect(draggedTo(80, collapsed, limits)).toEqual(collapsed);
    expect(draggedTo(107, collapsed, limits)).toEqual(collapsed);
    expect(draggedTo(108, collapsed, limits)).toEqual(open(160));
    expect(draggedTo(250, collapsed, limits)).toEqual(open(250));
  });
});

describe("toggled — a double click on the edge", () => {
  it("collapses an open menu and opens a collapsed one at the width it had", () => {
    expect(toggled(open(300))).toEqual({ width: 300, collapsed: true });
    expect(toggled({ width: 300, collapsed: true })).toEqual(open(300));
  });
});

describe("stepped — an arrow key on the edge", () => {
  it("moves the edge, never past the most", () => {
    expect(stepped(open(240), 16, limits)).toEqual(open(256));
    expect(stepped(open(240), -16, limits)).toEqual(open(224));
    expect(stepped(open(395), 16, limits)).toEqual(open(400));
  });

  it("stops at the least, and collapses on the step after", () => {
    expect(stepped(open(170), -16, limits)).toEqual(open(160));
    expect(stepped(open(160), -16, limits)).toEqual({ width: 160, collapsed: true });
  });

  it("opens a collapsed menu at the width it had on a step wider, and leaves it on a step narrower", () => {
    const collapsed = { width: 300, collapsed: true };
    expect(stepped(collapsed, 16, limits)).toEqual(open(300));
    expect(stepped(collapsed, -16, limits)).toBe(collapsed);
  });
});

describe("movesOf — which ways the edge can go", () => {
  it("says both for an open menu under its most — at its least too: narrower collapses it", () => {
    expect(movesOf(open(240), limits)).toBe("both");
    expect(movesOf(open(160), limits)).toBe("both");
  });

  it("says narrower at the most, wider when collapsed", () => {
    expect(movesOf(open(400), limits)).toBe("narrower");
    expect(movesOf({ width: 400, collapsed: true }, limits)).toBe("wider");
  });
});

describe("shownWidth", () => {
  it("is the open width, or the rail's when collapsed", () => {
    expect(shownWidth(open(240), limits)).toBe(240);
    expect(shownWidth({ width: 240, collapsed: true }, limits)).toBe(56);
  });
});

describe("readState — what local storage holds, read as data", () => {
  it("reads a state it wrote", () => {
    expect(readState('{"width":300,"collapsed":true}', limits)).toEqual({ width: 300, collapsed: true });
  });

  it("brings a width from other limits inside today's", () => {
    expect(readState('{"width":900,"collapsed":false}', limits)).toEqual(open(400));
    expect(readState('{"width":10,"collapsed":false}', limits)).toEqual(open(160));
  });

  it("takes anything that is not a state for no state", () => {
    for (const text of [null, "", "nonsense", "[]", '{"width":"wide","collapsed":false}', '{"width":300}', "null"]) {
      expect(readState(text, limits)).toBeUndefined();
    }
  });
});

describe("stateKeyOf", () => {
  it("names the menu's place in local storage", () => {
    expect(stateKeyOf("playground")).toBe("wirework:menu:playground");
  });
});
