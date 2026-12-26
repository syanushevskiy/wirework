// @vitest-environment jsdom
/** The grid table's hooks that hold logic and need no grid: rendered in jsdom, asserted on what they return and emit. */
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createStore } from "@wirework/store";
import type { ColumnFilter } from "@wirework/widget-contracts";
import type { ColumnChoice, FilterChoice } from "@wirework/antd-widgets/table-kit";
import { gridTableContract } from "../contract";
import type { MenuFilterProps } from "../options";
import { useFilterChoice } from "../grid/use-filter-choice";
import { useFiltersMenu } from "../grid/use-filters-menu";
import { useHeaderDropdown } from "../grid/use-header-dropdown";
import { useStandardFilter } from "../grid/use-standard-filter";

afterEach(cleanup);

const NOTHING: FilterChoice = { filterIn: {}, filterLike: {}, filterBetween: {} };
const Filter = () => null;

describe("useFilterChoice", () => {
  const paths = {
    filterIn: "list.filterIn",
    filterLike: "list.filterLike",
    filterBetween: "list.filterBetween",
    orderBy: "list.orderBy",
  };
  const ports = gridTableContract.io.inputs;

  it("reads the choice and the order from the store, and says whether anything is filtered by", () => {
    const store = createStore({ list: { filterIn: { state: ["Failed"] }, orderBy: { name: "ASC" } } });
    const { result } = renderHook(() => useFilterChoice(store, vi.fn(), paths, ports));
    expect(result.current.choice.filterIn).toEqual({ state: ["Failed"] });
    expect(result.current.order).toEqual({ name: "ASC" });
    expect(result.current.filtered).toBe(true);
    expect(result.current.keepsPeriods).toBe(true);
  });

  it("emits the whole choice when one property's changes — nothing empty in it", () => {
    const store = createStore({ list: { filterIn: { state: ["Failed"] }, filterLike: { name: "suite" } } });
    const emit = vi.fn();
    const { result } = renderHook(() => useFilterChoice(store, emit, paths, ports));
    act(() => result.current.choose("name", { kind: "text", text: "" }));
    expect(emit).toHaveBeenLastCalledWith("filter-changed", {
      filterIn: { state: ["Failed"] },
      filterLike: {},
      filterBetween: {},
    });
    act(() => result.current.clear(["state"]));
    expect(emit).toHaveBeenLastCalledWith("filter-changed", {
      filterIn: {},
      filterLike: { name: "suite" },
      filterBetween: {},
    });
    act(() => result.current.resetFilters());
    expect(emit).toHaveBeenLastCalledWith("filter-changed", NOTHING);
  });

  it("emits the order a sort goes round: ascending, descending, none", () => {
    const store = createStore({ list: { orderBy: { name: "ASC" } } });
    const emit = vi.fn();
    const { result } = renderHook(() => useFilterChoice(store, emit, paths, ports));
    act(() => result.current.sort("name"));
    expect(emit).toHaveBeenLastCalledWith("sort-changed", { orderBy: { name: "DESC" } });
    act(() => result.current.sort("id"));
    expect(emit).toHaveBeenLastCalledWith("sort-changed", { orderBy: { id: "ASC" } });
  });

  it("regression: a second press before the first one's order was rendered goes on from the order kept", () => {
    const store = createStore({ list: {} });
    // What a page's reaction does with the event: the order is written where it is kept, at once.
    const emit = vi.fn();
    emit.mockImplementation((event: string, payload: { orderBy?: unknown }) => {
      if (event === "sort-changed") store.set("list.orderBy", payload.orderBy);
    });
    const { result } = renderHook(() => useFilterChoice(store, emit, paths, ports));
    // The same `sort` twice — as two key presses in one frame call it, with no render in between.
    const { sort } = result.current;
    act(() => {
      sort("name");
      sort("name");
    });
    expect(emit).toHaveBeenNthCalledWith(1, "sort-changed", { orderBy: { name: "ASC" } });
    expect(emit).toHaveBeenNthCalledWith(2, "sort-changed", { orderBy: { name: "DESC" } });
  });

  it("keeps no periods while the filterBetween input is not bound", () => {
    const { result } = renderHook(() =>
      useFilterChoice(createStore(), vi.fn(), { ...paths, filterBetween: undefined }, ports),
    );
    expect(result.current.keepsPeriods).toBe(false);
    expect(result.current.filtered).toBe(false);
  });
});

describe("useFiltersMenu", () => {
  const filters = { text: Filter, own: Filter };
  const view = (choice: FilterChoice, clear = vi.fn()) => ({ choice, choose: vi.fn(), clear, keepsPeriods: true });

  it("is no menu when the page lists no filter, or none whose name is known", () => {
    expect(renderHook(() => useFiltersMenu([], filters, view(NOTHING))).result.current).toBeUndefined();
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    expect(
      renderHook(() => useFiltersMenu([{ name: "no-such" }], filters, view(NOTHING))).result.current,
    ).toBeUndefined();
  });

  it("lists the filters known, each with its label and whether it is filtering, and counts those that are", () => {
    const configured = [
      { name: "text", params: { id: "message", label: "Message" } },
      { name: "own", params: { properties: ["state", "runner"] } },
    ];
    const choice: FilterChoice = { ...NOTHING, filterIn: { runner: ["qa-1"] } };
    const { result } = renderHook(() => useFiltersMenu(configured, filters, view(choice)));
    expect(result.current?.entries.map((entry) => [entry.name, entry.label, entry.active])).toEqual([
      ["text", "Message", false],
      ["own", undefined, true],
    ]);
    expect(result.current?.count).toBe(1);
  });

  it("regression: resets what the filters SHOWN name — not what a name nobody registered names", () => {
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const clear = vi.fn();
    const configured = [
      { name: "text", params: { id: "message" } },
      { name: "unknown-filter", params: { id: "state" } },
    ];
    const { result } = renderHook(() => useFiltersMenu(configured, filters, view(NOTHING, clear)));
    act(() => result.current?.reset());
    expect(clear).toHaveBeenCalledWith(["message"]);
  });
});

describe("useStandardFilter", () => {
  const props = (params: Record<string, unknown>, keepsPeriods = true): MenuFilterProps => ({
    params,
    choice: { ...NOTHING, filterLike: { message: "Finished" } },
    choose: vi.fn(),
    keepsPeriods,
  });

  it("gives the control what its params name and what is chosen for it", () => {
    const given = props({ id: "message", label: "Message" });
    const { result } = renderHook(() => useStandardFilter("text", given));
    if ("problem" in result.current) throw new Error("the filter names a property");
    expect(result.current.control).toMatchObject({ title: "Message", property: "message", text: "Finished" });
    act(() => {
      if ("control" in result.current) result.current.control.change({ kind: "text", text: "Queued" });
    });
    expect(given.choose).toHaveBeenCalledWith("message", { kind: "text", text: "Queued" });
  });

  it("offers the options of a list of values — none when they are no options", () => {
    const { result } = renderHook(() => useStandardFilter("values", props({ id: "runner", options: "qa-1" })));
    expect("control" in result.current && result.current.control.filter).toEqual({ kind: "values", options: [] });
  });

  it("says what is wrong: no property named, a period on a table that keeps none", () => {
    expect(renderHook(() => useStandardFilter("text", props({ label: "Broken" }))).result.current).toEqual({
      problem: "no-id",
    });
    expect(renderHook(() => useStandardFilter("dates", props({ id: "started" }, false))).result.current).toEqual({
      problem: "no-periods",
    });
    expect("control" in renderHook(() => useStandardFilter("dates", props({ id: "started" }))).result.current).toBe(
      true,
    );
  });
});

describe("useHeaderDropdown", () => {
  const text: ColumnFilter = { kind: "text" };
  const values: ColumnFilter = { kind: "values", options: [{ value: "Failed" }, { value: "Queued" }] };

  it("starts from what the column is filtered by", () => {
    const choice: FilterChoice = { ...NOTHING, filterIn: { state: ["Failed"] } };
    const { result } = renderHook(() => useHeaderDropdown(values, "state", choice, vi.fn()));
    expect(result.current.dropdown.selectedKeys).toEqual(["Failed"]);
    expect(result.current.active).toBe(true);
    expect(result.current.open).toBe(false);
  });

  it("applies keys set and confirmed in one breath, and stays open when told to", () => {
    const choose = vi.fn<(property: string, next: ColumnChoice) => void>();
    const { result } = renderHook(() => useHeaderDropdown(values, "state", NOTHING, choose));
    act(() => result.current.setOpen(true));
    act(() => {
      result.current.dropdown.setSelectedKeys(["Queued"]);
      result.current.dropdown.confirm({ closeDropdown: false });
    });
    expect(choose).toHaveBeenLastCalledWith("state", { kind: "values", values: ["Queued"] });
    expect(result.current.open).toBe(true);
    act(() => result.current.dropdown.confirm());
    expect(result.current.open).toBe(false);
  });

  it("clears: nothing chosen is applied, and the draft is empty", () => {
    const choose = vi.fn<(property: string, next: ColumnChoice) => void>();
    const choice: FilterChoice = { ...NOTHING, filterLike: { name: "suite" } };
    const { result } = renderHook(() => useHeaderDropdown(text, "name", choice, choose));
    act(() => result.current.dropdown.clearFilters?.({ confirm: true, closeDropdown: false }));
    expect(choose).toHaveBeenLastCalledWith("name", { kind: "text", text: "" });
    expect(result.current.dropdown.selectedKeys).toEqual([]);
  });

  it("shows a choice made elsewhere, and keeps a draft that already says what was applied", () => {
    const choose = vi.fn();
    const { result, rerender } = renderHook(
      ({ choice }: { choice: FilterChoice }) => useHeaderDropdown(text, "name", choice, choose),
      { initialProps: { choice: NOTHING } },
    );
    // Typed with a space after it; what is applied is trimmed — the draft keeps the space the user is still typing after.
    act(() => result.current.dropdown.setSelectedKeys(["smoke "]));
    rerender({ choice: { ...NOTHING, filterLike: { name: "smoke" } } });
    expect(result.current.dropdown.selectedKeys).toEqual(["smoke "]);
    // "Reset Filters" above the table: the box shows nothing chosen.
    rerender({ choice: NOTHING });
    expect(result.current.dropdown.selectedKeys).toEqual([]);
  });

  it("closes on Escape — but not from inside a control with a popup of its own", () => {
    const { result } = renderHook(() => useHeaderDropdown(text, "name", NOTHING, vi.fn()));
    act(() => result.current.setOpen(true));
    const select = document.createElement("div");
    select.className = "ant-select";
    document.body.append(select);
    act(() => {
      select.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(result.current.open).toBe(true);
    act(() => {
      document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    });
    expect(result.current.open).toBe(false);
    select.remove();
  });
});
