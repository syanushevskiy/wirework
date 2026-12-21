/**
 * The arithmetic of row selection: what the keys become when a checkbox is
 * pressed — one row's, a range's with Shift, the header's.
 */
import { describe, expect, it } from "vitest";
import { heldSelection, sameKeys, toggledAll, toggledKey, toggledRange } from "../row-selection";

const order = ["a", "b", "c", "d", "e"];

describe("heldSelection", () => {
  it("says whether none, some or all of the rows held are selected", () => {
    expect(heldSelection([], order)).toBe("none");
    expect(heldSelection(["c"], order)).toBe("some");
    expect(heldSelection(["e", "d", "c", "b", "a"], order)).toBe("all");
  });

  it("counts only the rows held: a key whose row is elsewhere selects nothing here", () => {
    expect(heldSelection(["gone"], order)).toBe("none");
    expect(heldSelection(["gone", ...order], order)).toBe("all");
    expect(heldSelection(["gone"], [])).toBe("none");
  });
});

describe("toggledKey", () => {
  it("selects a row that was not, after the ones selected before, and lets go one that was", () => {
    expect(toggledKey(["c"], "a")).toEqual(["c", "a"]);
    expect(toggledKey(["c", "a"], "c")).toEqual(["a"]);
  });
});

describe("toggledRange", () => {
  it("selects every row from the last one pressed to this one, either way", () => {
    expect(toggledRange(["b"], order, "b", "d")).toEqual(["b", "c", "d"]);
    expect(toggledRange(["d"], order, "d", "b")).toEqual(["d", "b", "c"]);
  });

  it("lets the whole range go when the row pressed was selected", () => {
    expect(toggledRange(["a", "b", "c", "d"], order, "b", "d")).toEqual(["a"]);
  });

  it("is a press like any other without a row pressed before among the rows held", () => {
    expect(toggledRange(["a"], order, undefined, "c")).toEqual(["a", "c"]);
    expect(toggledRange(["a"], order, "gone", "c")).toEqual(["a", "c"]);
    expect(toggledRange(["a"], order, "a", "elsewhere")).toEqual(["a", "elsewhere"]);
  });
});

describe("sameKeys", () => {
  it("is true for the same keys in the same order, and for nothing else", () => {
    expect(sameKeys([], [])).toBe(true);
    expect(sameKeys(["a", "b"], ["a", "b"])).toBe(true);
    expect(sameKeys(["a", "b"], ["b", "a"])).toBe(false);
    expect(sameKeys(["a"], ["a", "b"])).toBe(false);
  });
});

describe("toggledAll", () => {
  it("selects every row held, keeping what was selected and its order", () => {
    expect(toggledAll(["c", "gone"], order)).toEqual(["c", "gone", "a", "b", "d", "e"]);
  });

  it("lets go every row held when they all are selected — and only those", () => {
    expect(toggledAll(["gone", ...order], order)).toEqual(["gone"]);
  });
});
