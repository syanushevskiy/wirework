/**
 * What a press on a row is for (row-click.ts): the rules two settings give —
 * a row that is its link (`rowLink`), cells that wait for a key
 * (`cellSelectionKey`) — and what each press then is.
 */
import { describe, expect, it } from "vitest";
import type { TableColumn } from "@wirework/widget-contracts";
import {
  clickIsTheRows,
  NO_ROW_RULES,
  plainClick,
  pressSelectsCells,
  rowAddress,
  rowRulesOf,
  type PressKeys,
} from "../row-click";

const columns: TableColumn[] = [
  { title: "#", property: "id" },
  { title: "Name", property: "name", cell: { kind: "link", to: "/demo/runs/{id}" } },
  { title: "Status", property: "status", cell: { kind: "tag", tones: {} } },
];

const PLAIN: PressKeys = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };
const held = (keys: Partial<PressKeys>): PressKeys => ({ ...PLAIN, ...keys });

describe("rowRulesOf", () => {
  it("says nothing special of a table as it comes: a row is a row, a press selects cells", () => {
    expect(rowRulesOf(columns, "", true, "none")).toBe(NO_ROW_RULES);
    expect(NO_ROW_RULES).toEqual({ link: undefined, keyed: false, problem: undefined });
  });

  it("makes the row the link of the column named, with that column's address", () => {
    expect(rowRulesOf(columns, "name", true, "none")).toEqual({
      link: { property: "name", to: "/demo/runs/{id}" },
      keyed: false,
      problem: undefined,
    });
  });

  it("says a column that is no link column — and one there is not — is a problem, and the rows are no links", () => {
    expect(rowRulesOf(columns, "status", true, "none")).toMatchObject({
      link: undefined,
      problem: 'rowLink names "status", which is no column with a link cell',
    });
    expect(rowRulesOf(columns, "id", true, "none").link).toBeUndefined();
    expect(rowRulesOf(columns, "nowhere", true, "none").problem).toContain('"nowhere"');
  });

  it("has nothing to complain of while the table knows no columns yet", () => {
    expect(rowRulesOf([], "name", true, "none")).toEqual({ link: undefined, keyed: false, problem: undefined });
  });

  it("makes cells wait for a key only where cells are selected at all", () => {
    expect(rowRulesOf(columns, "", true, "modifier").keyed).toBe(true);
    expect(rowRulesOf(columns, "name", true, "modifier").keyed).toBe(true);
    expect(rowRulesOf(columns, "", false, "modifier").keyed).toBe(false);
  });
});

describe("whose a press is", () => {
  const keyed = rowRulesOf(columns, "name", true, "modifier");
  const open = rowRulesOf(columns, "name", true, "none");

  it("selects cells at any press, until cells wait for a key", () => {
    expect(pressSelectsCells(false, PLAIN)).toBe(true);
    expect(pressSelectsCells(true, PLAIN)).toBe(false);
  });

  it.each([
    ["Command, or the Windows key", { metaKey: true }],
    ["Ctrl", { ctrlKey: true }],
    ["Shift, which reaches further", { shiftKey: true }],
  ])("selects cells with %s held, and that press is not the row's", (_key, keys) => {
    expect(pressSelectsCells(true, held(keys))).toBe(true);
    expect(clickIsTheRows(keyed, held(keys))).toBe(false);
  });

  it("leaves Alt to nobody: it selects no cells, and the click is the row's", () => {
    expect(pressSelectsCells(true, held({ altKey: true }))).toBe(false);
    expect(clickIsTheRows(keyed, held({ altKey: true }))).toBe(true);
  });

  it("gives every click to the row where cells wait for no key — as it always was", () => {
    expect(clickIsTheRows(open, PLAIN)).toBe(true);
    expect(clickIsTheRows(open, held({ metaKey: true }))).toBe(true);
    expect(clickIsTheRows(keyed, PLAIN)).toBe(true);
  });

  it("calls a click plain with the first button and nothing held", () => {
    expect(plainClick(PLAIN)).toBe(true);
    expect(plainClick(held({ button: 1 }))).toBe(false);
    expect(plainClick(held({ altKey: true }))).toBe(false);
    expect(plainClick(held({ metaKey: true }))).toBe(false);
  });
});

describe("rowAddress", () => {
  const rules = rowRulesOf(columns, "name", true, "none");

  it("is the link column's address for the row — at a plain click, and for the keyboard", () => {
    expect(rowAddress(rules, { id: "123456", name: "Nightly" }, PLAIN)).toEqual({
      href: "/demo/runs/123456",
      property: "name",
    });
    expect(rowAddress(rules, { id: "a b" })).toEqual({ href: "/demo/runs/a%20b", property: "name" });
  });

  it("is nothing at a click with a key held or another button: that is no way to follow a link", () => {
    expect(rowAddress(rules, { id: "1" }, held({ metaKey: true }))).toBeUndefined();
    expect(rowAddress(rules, { id: "1" }, held({ shiftKey: true }))).toBeUndefined();
    expect(rowAddress(rules, { id: "1" }, held({ button: 1 }))).toBeUndefined();
  });

  it("is nothing where the rows are no links, or the row has no value for the address", () => {
    expect(rowAddress(NO_ROW_RULES, { id: "1" }, PLAIN)).toBeUndefined();
    expect(rowAddress(rules, { name: "No id" }, PLAIN)).toBeUndefined();
  });

  it("never leads out of the application, whatever the row holds", () => {
    // A slot's value is encoded: it cannot turn the address into another origin's.
    const leads = rowAddress(rules, { id: "/evil.example" }, PLAIN);
    expect(leads?.href).toBe("/demo/runs/%2Fevil.example");
    // And an address that is not the application's is not followed at all.
    const outside = { link: { property: "name", to: "//evil.example/{id}" }, keyed: false, problem: undefined };
    expect(rowAddress(outside, { id: "1" }, PLAIN)).toBeUndefined();
  });
});
