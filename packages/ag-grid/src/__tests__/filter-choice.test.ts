import { describe, expect, it } from "vitest";
import type { ColumnFilter } from "@wirework/widget-contracts";
import type { FilterChoice } from "@wirework/antd-widgets/table-kit";
import { filtersBy, nextOrder, propertiesOf, withoutProperties } from "../grid/filter-choice";
import { appliedKeys, choiceOf } from "../grid/use-header-dropdown";

const choice: FilterChoice = {
  filterIn: { state: ["Failed"], runner: ["qa-1", "qa-2"] },
  filterLike: { name: "suite" },
  filterBetween: { started: ["2026-10-01", ""] },
};

describe("nextOrder", () => {
  it("goes ascending, descending, then not at all", () => {
    expect(nextOrder({}, "name")).toEqual({ name: "ASC" });
    expect(nextOrder({ name: "ASC" }, "name")).toEqual({ name: "DESC" });
    expect(nextOrder({ name: "DESC" }, "name")).toEqual({});
  });

  it("sorts by one column at a time", () => {
    expect(nextOrder({ name: "DESC" }, "id")).toEqual({ id: "ASC" });
  });
});

describe("withoutProperties", () => {
  it("takes the named properties out of every group and leaves the rest", () => {
    expect(withoutProperties(choice, ["runner", "name", "started"])).toEqual({
      filterIn: { state: ["Failed"] },
      filterLike: {},
      filterBetween: {},
    });
  });

  it("changes nothing for a property that is not filtered by", () => {
    expect(withoutProperties(choice, ["branch"])).toEqual(choice);
  });
});

describe("filtersBy", () => {
  it("is true for values, a text, or a period with one end", () => {
    expect(filtersBy(choice, "state")).toBe(true);
    expect(filtersBy(choice, "name")).toBe(true);
    expect(filtersBy(choice, "started")).toBe(true);
  });

  it("is false for nothing chosen — an empty list, an empty text, a period open at both ends", () => {
    const empty: FilterChoice = {
      filterIn: { state: [] },
      filterLike: { name: "" },
      filterBetween: { started: ["", ""] },
    };
    expect(filtersBy(empty, "state")).toBe(false);
    expect(filtersBy(empty, "name")).toBe(false);
    expect(filtersBy(empty, "started")).toBe(false);
    expect(filtersBy(empty, "branch")).toBe(false);
  });
});

describe("propertiesOf", () => {
  it("is the filter's id", () => {
    expect(propertiesOf({ name: "text", params: { id: "message" } })).toEqual(["message"]);
  });

  it("is the properties of a filter of several — the texts among them", () => {
    expect(propertiesOf({ name: "own", params: { id: "ignored", properties: ["state", 7, "runner"] } })).toEqual([
      "state",
      "runner",
    ]);
  });

  it("is nothing for a filter that names neither", () => {
    expect(propertiesOf({ name: "own" })).toEqual([]);
    expect(propertiesOf({ name: "own", params: { id: "" } })).toEqual([]);
  });
});

describe("a header dropdown's keys", () => {
  it("are the values chosen, and back", () => {
    const filter: ColumnFilter = { kind: "values", options: [] };
    expect(appliedKeys(filter, "runner", choice)).toEqual(["qa-1", "qa-2"]);
    expect(appliedKeys(filter, "branch", choice)).toEqual([]);
    expect(choiceOf(filter, ["qa-3"])).toEqual({ kind: "values", values: ["qa-3"] });
  });

  it("are the one text searched for, and back", () => {
    const filter = { kind: "text" } as const;
    expect(appliedKeys(filter, "name", choice)).toEqual(["suite"]);
    expect(appliedKeys(filter, "reference", choice)).toEqual([]);
    expect(choiceOf(filter, [])).toEqual({ kind: "text", text: "" });
    expect(choiceOf(filter, ["smoke"])).toEqual({ kind: "text", text: "smoke" });
  });

  it("are the two ends of a period — none while both are open —, and back", () => {
    const filter = { kind: "dates" } as const;
    expect(appliedKeys(filter, "started", choice)).toEqual(["2026-10-01", ""]);
    expect(appliedKeys(filter, "finished", choice)).toEqual([]);
    expect(choiceOf(filter, [])).toEqual({ kind: "dates", period: ["", ""] });
    expect(choiceOf(filter, ["", "2026-10-10"])).toEqual({ kind: "dates", period: ["", "2026-10-10"] });
  });
});
