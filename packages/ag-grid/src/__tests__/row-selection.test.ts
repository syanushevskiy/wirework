// @vitest-environment jsdom
/**
 * The table kit's row selection, as every table kind uses it (it is rendered here because this package's tests
 * run hooks in jsdom): what a press of a checkbox does to the keys — the page's or the table's own —, and the
 * click a row hears that is not its own.
 */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createStore } from "@wirework/store";
import { clickedOn, useRowSelection, type RenderedRow } from "@wirework/antd-widgets/table-kit";
import { gridTableContract } from "../contract";

afterEach(cleanup);

const ports = gridTableContract.io.inputs;
const rows: RenderedRow[] = ["a", "b", "c", "d"].map((key, index) => ({ key, index, row: { id: key } }));
const MULTIPLE = { rowSelection: "multiple" } as const;
const PLAIN = { button: 0, metaKey: false, ctrlKey: false, shiftKey: false, altKey: false };

describe("useRowSelection", () => {
  it("is nothing for a table that selects no rows", () => {
    const { result } = renderHook(() =>
      useRowSelection(createStore({}), vi.fn(), {}, ports, { rowSelection: "none" }, rows),
    );
    expect(result.current).toBeUndefined();
  });

  it("reads the keys from the store and emits every change with all the keys and the rows it holds", () => {
    const store = createStore({ list: { selected: ["c", "gone"] } });
    const emit = vi.fn();
    const { result } = renderHook(() =>
      useRowSelection(store, emit, { selectedKeys: "list.selected" }, ports, MULTIPLE, rows),
    );
    expect(result.current?.keys).toEqual(["c", "gone"]);
    expect(result.current?.rows).toEqual([{ id: "c" }]);
    expect(result.current?.isSelected("c")).toBe(true);
    expect(result.current?.held).toBe("some");
    act(() => result.current?.toggle("a", false));
    // The store is the page's: the hook emits, a reaction writes — here nothing has written yet.
    expect(emit).toHaveBeenLastCalledWith("row-selection-changed", {
      keys: ["c", "gone", "a"],
      rows: [{ id: "a" }, { id: "c" }],
    });
    expect(result.current?.keys).toEqual(["c", "gone"]);
  });

  it("keeps the keys itself while no store path is bound", () => {
    const emit = vi.fn();
    const { result } = renderHook(() => useRowSelection(createStore({}), emit, {}, ports, MULTIPLE, rows));
    act(() => result.current?.toggle("b", false));
    expect(result.current?.keys).toEqual(["b"]);
    act(() => result.current?.toggle("d", true));
    expect(result.current?.keys).toEqual(["b", "c", "d"]);
    act(() => result.current?.toggleAll());
    expect(result.current?.held).toBe("all");
    act(() => result.current?.toggleAll());
    expect(result.current?.keys).toEqual([]);
    expect(emit).toHaveBeenCalledTimes(4);
  });

  it("begins no range at a row of a selection that is gone: after Clear, after the header's checkbox, with nothing selected", () => {
    const { result } = renderHook(() => useRowSelection(createStore({}), vi.fn(), {}, ports, MULTIPLE, rows));
    act(() => result.current?.toggle("a", false));
    act(() => result.current?.clear());
    act(() => result.current?.toggle("c", true));
    expect(result.current?.keys).toEqual(["c"]);
    // Every row, then none: the next Shift press is one row's.
    act(() => result.current?.toggleAll());
    act(() => result.current?.toggleAll());
    act(() => result.current?.toggle("d", true));
    expect(result.current?.keys).toEqual(["d"]);
  });

  it("says nothing when a press changes nothing: the header's on an empty list, Clear with nothing selected", () => {
    const emit = vi.fn();
    const { result } = renderHook(() => useRowSelection(createStore({}), emit, {}, ports, MULTIPLE, []));
    expect(result.current?.empty).toBe(true);
    act(() => result.current?.toggleAll());
    act(() => result.current?.clear());
    expect(emit).not.toHaveBeenCalled();
  });
});

describe("clickedOn", () => {
  const row = document.createElement("div");
  row.innerHTML = '<span data-property="name"><a href="/runs/1">Run</a></span><button>Act</button><i>text</i>';
  document.body.append(row);

  it("tells the row from a control inside it and from a link the page follows", () => {
    expect(clickedOn(row.querySelector("i"), row, PLAIN)).toEqual({ on: "row" });
    expect(clickedOn(row.querySelector("button"), row, PLAIN)).toEqual({ on: "control" });
    expect(clickedOn(row.querySelector("a"), row, PLAIN)).toEqual({
      on: "link",
      href: "/runs/1",
      property: "name",
      follow: true,
    });
    expect(clickedOn(row.querySelector("a"), row, { ...PLAIN, metaKey: true })).toMatchObject({ follow: false });
  });

  it("regression: a click React brings up from a box a cell opened OUTSIDE the row is not the row's", () => {
    // A question's OK lives in a portal: React hands its click to the row that rendered it.
    const popup = document.createElement("div");
    popup.innerHTML = "<button>OK</button><p>Sure?</p>";
    document.body.append(popup);
    expect(clickedOn(popup.querySelector("button"), row, PLAIN)).toEqual({ on: "control" });
    expect(clickedOn(popup.querySelector("p"), row, PLAIN)).toEqual({ on: "control" });
  });
});
