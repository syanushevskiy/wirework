import { describe, expect, it } from "vitest";
import {
  NO_COLUMN_STATE,
  columnStateKey,
  droppedColumn,
  isColumnStateChanged,
  movedColumn,
  SWAP_AT,
  SWAP_SLACK,
  columnKeys,
  draggedOrder,
  movedOrder,
  passesColumn,
  orderedColumns,
  pinnedColumn,
  shownColumns,
  toggledColumn,
  toggledColumns,
} from "../column-state";

const columns = [{ property: "id" }, { property: "name" }, { property: "team" }, { property: "status" }];
const names = (list: { property: string }[]) => list.map((column) => column.property);

describe("movedOrder — the shown columns put into another order where they stand", () => {
  it("is the new order when every column is shown", () => {
    expect(movedOrder(["id", "name", "team"], ["team", "id", "name"])).toEqual(["team", "id", "name"]);
  });

  it("keeps a hidden column in its place among the others", () => {
    // "name" is hidden: the three shown ones were dragged into another order around it.
    expect(movedOrder(["id", "name", "team", "status"], ["status", "id", "team"])).toEqual([
      "status",
      "name",
      "id",
      "team",
    ]);
  });

  it("changes nothing when the order reported is the order there is", () => {
    expect(movedOrder(["id", "name", "team"], ["id", "team"])).toEqual(["id", "name", "team"]);
  });
});

describe("passesColumn — how far into the next header the pointer must be", () => {
  // A header 100 wide that begins at 200: the swap point is 15% in from the edge the dragged column comes to.
  const header = { left: 200, width: 100 };

  it("passes a column on the right once the pointer is 15% into its header — well before its middle", () => {
    expect(SWAP_AT).toBe(0.15);
    expect(passesColumn("right", header, 214, "name", undefined)).toBe(false);
    expect(passesColumn("right", header, 216, "name", undefined)).toBe(true);
  });

  it("passes a column on the left the same way, from its right edge", () => {
    expect(passesColumn("left", header, 286, "name", undefined)).toBe(false);
    expect(passesColumn("left", header, 284, "name", undefined)).toBe(true);
  });

  it("does not pass back the column just passed while the pointer holds still", () => {
    // Dragged to the right past "name" with the pointer at 216. The two have changed places, and the same pointer
    // is deep in "name"'s header again (a narrow column past a wide one): it must not go back.
    const last = { property: "name", towards: "right", x: 216 } as const;
    // "name" where it stands now: wide, and the pointer far inside the part that would send the column back.
    const moved = { left: 120, width: 200 };
    expect(passesColumn("left", moved, 216, "name", undefined)).toBe(true);
    expect(passesColumn("left", moved, 216, "name", last)).toBe(false);
    // Nor while the hand trembles.
    expect(passesColumn("left", moved, 216 - SWAP_SLACK, "name", last)).toBe(false);
    // It goes back when the pointer has come back behind where they swapped.
    expect(passesColumn("left", moved, 216 - SWAP_SLACK - 1, "name", last)).toBe(true);
  });

  it("holds a column passed to the LEFT back the same way, until the pointer has come back to the right", () => {
    const last = { property: "name", towards: "left", x: 284 } as const;
    // "name" where it stands now, on the right again: the same pointer is far enough into it to send the column on.
    const moved = { left: 260, width: 200 };
    expect(passesColumn("right", moved, 300, "name", undefined)).toBe(true);
    expect(passesColumn("right", moved, 284 + SWAP_SLACK, "name", last)).toBe(false);
    expect(passesColumn("right", moved, 284 + SWAP_SLACK + 1, "name", last)).toBe(true);
  });

  it("holds back only the column passed last, and only the way back", () => {
    const last = { property: "name", towards: "right", x: 216 } as const;
    // Another column on the left is passed as any.
    expect(passesColumn("left", { left: 120, width: 100 }, 200, "team", last)).toBe(true);
    // The same column further in the same direction (it stands on the right again: the drag went round) is too.
    expect(passesColumn("right", header, 230, "name", last)).toBe(true);
  });
});

describe("columnKeys — a key that stays with its column when the columns change places", () => {
  const named = (...properties: string[]) => properties.map((property) => ({ property }));

  it("is the same for a column wherever it stands", () => {
    expect(columnKeys(named("id", "name", "team"))).toEqual(["0:id", "0:name", "0:team"]);
    expect(columnKeys(named("team", "id", "name"))).toEqual(["0:team", "0:id", "0:name"]);
  });

  it("tells two columns of one property apart, by which comes first", () => {
    expect(columnKeys(named("name", "id", "name"))).toEqual(["0:name", "0:id", "1:name"]);
  });
});

describe("draggedOrder — a dragged column takes a place before or after another", () => {
  const shown = ["id", "name", "team", "status"];

  it("puts the column before the other one, or after it", () => {
    expect(draggedOrder(shown, "status", "name", "before")).toEqual(["id", "status", "name", "team"]);
    expect(draggedOrder(shown, "id", "team", "after")).toEqual(["name", "team", "id", "status"]);
    expect(draggedOrder(shown, "id", "status", "after")).toEqual(["name", "team", "status", "id"]);
    expect(draggedOrder(shown, "status", "id", "before")).toEqual(["status", "id", "name", "team"]);
  });

  it("is nothing when the drop moves nothing", () => {
    // Onto itself; to the place it already holds, from either side.
    expect(draggedOrder(shown, "name", "name", "before")).toBeUndefined();
    expect(draggedOrder(shown, "name", "team", "before")).toBeUndefined();
    expect(draggedOrder(shown, "name", "id", "after")).toBeUndefined();
  });

  it("is nothing for a column the table does not show", () => {
    expect(draggedOrder(shown, "hidden", "name", "before")).toBeUndefined();
    expect(draggedOrder(shown, "name", "hidden", "before")).toBeUndefined();
  });
});

describe("column state — what the column menu made of a table's columns", () => {
  it("changes nothing while empty", () => {
    expect(shownColumns(columns, NO_COLUMN_STATE)).toBe(columns);
    expect(isColumnStateChanged(NO_COLUMN_STATE)).toBe(false);
  });

  it("hides the columns it names and shows them again", () => {
    const hidden = toggledColumn(NO_COLUMN_STATE, "team", false);
    expect(names(shownColumns(columns, hidden))).toEqual(["id", "name", "status"]);
    expect(isColumnStateChanged(hidden)).toBe(true);
    expect(toggledColumn(hidden, "team", true)).toEqual(NO_COLUMN_STATE);
  });

  it("hides and shows every column at once, keeping the order", () => {
    const moved = movedColumn(columns, NO_COLUMN_STATE, "status", "id", "before");
    const none = toggledColumns(columns, moved, false);
    expect(shownColumns(columns, none)).toEqual([]);
    expect(none.order).toEqual(moved.order);
    expect(toggledColumns(columns, none, true)).toEqual(moved);
  });

  it("moves a column before or after another", () => {
    const first = movedColumn(columns, NO_COLUMN_STATE, "status", "id", "before");
    expect(first.order).toEqual(["status", "id", "name", "team"]);
    const then = movedColumn(columns, first, "id", "team", "after");
    expect(names(shownColumns(columns, then))).toEqual(["status", "name", "team", "id"]);
  });

  it("is unchanged again when a move brings the configured order back", () => {
    const moved = movedColumn(columns, NO_COLUMN_STATE, "name", "id", "before");
    expect(movedColumn(columns, moved, "name", "id", "after")).toEqual(NO_COLUMN_STATE);
  });

  it("leaves the state alone for a move onto itself or onto a column the table lacks", () => {
    expect(movedColumn(columns, NO_COLUMN_STATE, "name", "name", "after")).toBe(NO_COLUMN_STATE);
    expect(movedColumn(columns, NO_COLUMN_STATE, "name", "gone", "after")).toBe(NO_COLUMN_STATE);
  });

  it("puts a column the state does not name after the ones it does, and skips one the table lost", () => {
    const state = { order: ["status", "gone", "id"], hidden: ["gone"] };
    expect(names(orderedColumns(columns, state))).toEqual(["status", "id", "name", "team"]);
    expect(names(shownColumns(columns, state))).toEqual(["status", "id", "name", "team"]);
  });

  it("never hides a required column — not one by one, not all at once, not from a state that says so", () => {
    const withRequired = [{ property: "id", required: true }, { property: "name" }, { property: "team" }];
    expect(toggledColumns(withRequired, NO_COLUMN_STATE, false).hidden).toEqual(["name", "team"]);
    expect(names(shownColumns(withRequired, { order: [], hidden: ["id", "team"] }))).toEqual(["id", "name"]);
  });

  it("stands pinned columns at their edges: left first, right last, each group in the state's order", () => {
    const pinned = pinnedColumn(pinnedColumn(NO_COLUMN_STATE, "status", "left"), "id", "right");
    expect(pinned).toEqual({ order: [], hidden: [], pinned: { status: "left", id: "right" } });
    expect(names(orderedColumns(columns, pinned))).toEqual(["status", "name", "team", "id"]);
    expect(isColumnStateChanged(pinned)).toBe(true);
    // A second column pinned left stands where the order puts it among them.
    const two = pinnedColumn(pinned, "team", "left");
    expect(names(shownColumns(columns, two))).toEqual(["team", "status", "name", "id"]);
    // Hidden wins over pinned.
    expect(names(shownColumns(columns, toggledColumn(two, "status", false)))).toEqual(["team", "name", "id"]);
  });

  it("says nothing of pins once the last one is let go", () => {
    const pinned = pinnedColumn(NO_COLUMN_STATE, "status", "left");
    expect(pinnedColumn(pinned, "status", undefined)).toEqual(NO_COLUMN_STATE);
    // Another edge replaces the first.
    expect(pinnedColumn(pinned, "status", "right").pinned).toEqual({ status: "right" });
  });

  it("pins a dragged column as the one it is dropped beside, and lets go one dragged out of the pinned", () => {
    const pinned = pinnedColumn(NO_COLUMN_STATE, "status", "left");
    const joined = droppedColumn(columns, pinned, "team", "status", "before");
    expect(joined.pinned).toEqual({ status: "left", team: "left" });
    expect(names(orderedColumns(columns, joined))).toEqual(["team", "status", "id", "name"]);
    const left = droppedColumn(columns, joined, "status", "name", "after");
    expect(left.pinned).toEqual({ team: "left" });
    expect(names(orderedColumns(columns, left))).toEqual(["team", "id", "name", "status"]);
    // A drop that moves nothing changes nothing.
    expect(droppedColumn(columns, pinned, "team", "team", "after")).toBe(pinned);
  });

  it("keeps the state under the configured key, or one made from the rows path", () => {
    expect(columnStateKey("my-key", "runs.data")).toBe("my-key");
    expect(columnStateKey("", "runs.data")).toBe("wirework:columns:runs.data");
  });
});
