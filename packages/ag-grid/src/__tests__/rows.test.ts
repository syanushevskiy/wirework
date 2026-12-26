import { describe, expect, it } from "vitest";
import type { RenderedRow } from "@wirework/antd-widgets/table-kit";
import {
  FILTER_ROW_HEIGHT,
  HEADER_HEIGHT,
  ROW_HEIGHT,
  gridRows,
  naturalHeight,
  rowsInView,
  sidewaysBar,
} from "../grid/rows";

const rendered = (keys: string[]): RenderedRow[] => keys.map((key, index) => ({ key, row: { id: key }, index }));

describe("gridRows", () => {
  it("is the rows held when the list is not windowed", () => {
    const rows = gridRows(rendered(["a", "b"]), 0, 2);
    expect(rows.map((row) => [row.id, row.index])).toEqual([
      ["a", 0],
      ["b", 1],
    ]);
    expect(rows.every((row) => row.rendered !== undefined)).toBe(true);
  });

  it("has a blank row for every place of the list that is not held", () => {
    const rows = gridRows(rendered(["c", "d"]), 2, 6);
    expect(rows).toHaveLength(6);
    expect(rows.map((row) => row.rendered?.key)).toEqual([undefined, undefined, "c", "d", undefined, undefined]);
    expect(rows.map((row) => row.index)).toEqual([0, 1, 2, 3, 4, 5]);
    // Every row has an id of its own: the grid tells them apart by it.
    expect(new Set(rows.map((row) => row.id)).size).toBe(6);
  });

  it("spans the rows held when they reach past the total known", () => {
    expect(gridRows(rendered(["a", "b", "c"]), 4, 5)).toHaveLength(7);
  });

  it("tells two rows with one key apart", () => {
    const rows = gridRows(rendered(["a", "a", "a"]), 0, 3);
    expect(new Set(rows.map((row) => row.id)).size).toBe(3);
    expect(rows[0]?.id).toBe("a");
  });

  it("keeps a row's record while the row, its key and its place are the same", () => {
    const held = rendered(["a", "b"]);
    const first = gridRows(held, 0, 4);
    // The same rows as new rendered records (a list read again), and one more known.
    const again = gridRows(
      held.map((row) => ({ ...row })),
      0,
      5,
    );
    expect(again[0]).toBe(first[0]);
    expect(again[1]).toBe(first[1]);
    // A blank place is the same record for ever.
    expect(again[3]).toBe(first[3]);
  });

  it("regression: makes a new record when the slice drops rows before it — the same place in the list, another among the rows held", () => {
    const rows = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const first = gridRows(
      rows.map((row, index) => ({ key: row.id, row, index })),
      0,
      3,
    );
    // The first row left the slice: "b" is still the list's second row, and now the first of the rows held.
    const trimmed = gridRows(
      rows.slice(1).map((row, index) => ({ key: row.id, row, index })),
      1,
      3,
    );
    expect(trimmed[1]?.index).toBe(1);
    expect(trimmed[1]?.rendered?.index).toBe(0);
    expect(trimmed[1]).not.toBe(first[1]);
  });

  it("makes a new record for a row that changed, or moved", () => {
    const held = rendered(["a", "b"]);
    const first = gridRows(held, 0, 2);
    const changed = gridRows([{ key: "a", row: { id: "a", favorite: true }, index: 0 }, held[1] as RenderedRow], 0, 2);
    expect(changed[0]).not.toBe(first[0]);
    expect(changed[1]).toBe(first[1]);
    const moved = gridRows(held, 1, 3);
    expect(moved[1]).not.toBe(first[0]);
    expect(moved[1]?.rendered?.key).toBe("a");
  });
});

describe("naturalHeight", () => {
  const STATUS = 32;

  const rows = (count: number): number => count * ROW_HEIGHT;

  it("is the header, the rows and the line under them", () => {
    expect(naturalHeight(rows(5), 1000, STATUS)).toBe(HEADER_HEIGHT + 5 * ROW_HEIGHT + STATUS + 3);
  });

  it("is as tall as rows of their own heights are together", () => {
    expect(naturalHeight(52 + 32 + 72, 1000, STATUS)).toBe(HEADER_HEIGHT + 156 + STATUS + 3);
  });

  it("leaves room to say that there are no rows", () => {
    expect(naturalHeight(0, 1000, STATUS)).toBe(HEADER_HEIGHT + 3 * ROW_HEIGHT + STATUS + 3);
    expect(naturalHeight(rows(1), 1000, STATUS)).toBe(naturalHeight(0, 1000, STATUS));
  });

  it("is never more than the height the page gave", () => {
    expect(naturalHeight(rows(200), 320, STATUS)).toBe(320);
  });

  it("counts a header taller than one line — the filter row, a title that wraps", () => {
    expect(naturalHeight(rows(5), 1000, STATUS, HEADER_HEIGHT + FILTER_ROW_HEIGHT)).toBe(
      naturalHeight(rows(5), 1000, STATUS) + FILTER_ROW_HEIGHT,
    );
  });
});

describe("sidewaysBar", () => {
  it("is the scrollbar's thickness while the columns need more than the box is wide", () => {
    expect(sidewaysBar(728, 1062, 16)).toBe(16);
  });

  it("is nothing while the columns fit", () => {
    expect(sidewaysBar(1200, 1062, 16)).toBe(0);
    expect(sidewaysBar(1062, 1062, 16)).toBe(0);
  });

  it("is nothing where scrollbars are drawn over the content, and for a box not laid out yet", () => {
    expect(sidewaysBar(728, 1062, 0)).toBe(0);
    expect(sidewaysBar(0, 1062, 16)).toBe(0);
  });

  it("makes a list as tall as its rows that much taller", () => {
    const STATUS = 32;
    expect(naturalHeight(4 * ROW_HEIGHT, 1000, STATUS + sidewaysBar(728, 1062, 16))).toBe(
      naturalHeight(4 * ROW_HEIGHT, 1000, STATUS) + 16,
    );
  });
});

describe("rowsInView", () => {
  // Rows of their own heights, as wrapped cells make them: 0–40, 40–72, 72–132, 132–164.
  const placed = [
    { index: 10, top: 0, height: 40 },
    { index: 11, top: 40, height: 32 },
    { index: 12, top: 72, height: 60 },
    { index: 13, top: 132, height: 32 },
  ];

  it("is the first and the last row a view touches", () => {
    expect(rowsInView(placed, 0, 100)).toEqual({ first: 10, last: 12 });
    expect(rowsInView(placed, 50, 100)).toEqual({ first: 11, last: 13 });
  });

  it("leaves out a row that ends where the view begins, and one that begins where it ends", () => {
    expect(rowsInView(placed, 40, 32)).toEqual({ first: 11, last: 11 });
  });

  it("takes a view scrolled to a row as standing at it, a hair above or not", () => {
    expect(rowsInView(placed, 71.6, 50)).toEqual({ first: 12, last: 12 });
  });

  it("is nothing while no rendered row is in view", () => {
    expect(rowsInView([], 0, 100)).toBeUndefined();
    expect(rowsInView(placed, 500, 100)).toBeUndefined();
  });
});
