/**
 * The standard `button` is held to its params WHERE THE PAGE IS CHECKED: a
 * table's template that describes one wrongly is refused with the place —
 * so boot, Import and a builder say it, and the button is never silently
 * missing. A name of the host's own keeps its params to itself.
 */
import { describe, expect, it } from "vitest";
import { infiniteTableContract } from "../infinite-table";
import { tableContract } from "../table";

const template = (settings: Record<string, unknown>) => ({ inputs: { rows: "invoices.rows" }, ...settings });

/** Where a template is refused: the paths of its issues, dotted. */
const refusedAt = (settings: Record<string, unknown>, contract = tableContract): string[] => {
  const read = contract.viewModel.safeParse(template(settings));
  return read.success ? [] : read.error.issues.map((issue) => issue.path.join("."));
};

describe("a table's standard buttons", () => {
  it("are accepted as the contract describes them, in the bar and in a row", () => {
    expect(
      refusedAt({
        toolbar: [
          { name: "refresh" },
          {
            name: "button",
            params: { id: "archive", label: "Archive", icon: "delete", danger: true, needsSelection: true },
          },
        ],
        rowActions: [
          { name: "favorite" },
          {
            name: "button",
            params: { id: "approve", label: "Approve", icon: "check", pinned: true, confirm: "Sure?" },
          },
        ],
      }),
    ).toEqual([]);
  });

  it("are refused where they are wrong: no id, an id that is no name, an icon nobody draws, a key the button has not", () => {
    expect(refusedAt({ toolbar: [{ name: "refresh" }, { name: "button", params: { label: "No id" } }] })).toEqual([
      "toolbar.1.params.id",
    ]);
    expect(refusedAt({ toolbar: [{ name: "button", params: { id: "Not Kebab", label: "x" } }] })).toEqual([
      "toolbar.0.params.id",
    ]);
    expect(refusedAt({ rowActions: [{ name: "button", params: { id: "go", label: "Go", icon: "rocket" } }] })).toEqual([
      "rowActions.0.params.icon",
    ]);
    // A bar button's key on a row's button, and the other way round: each has its own.
    expect(
      refusedAt({ rowActions: [{ name: "button", params: { id: "go", label: "Go", needsSelection: true } }] }),
    ).toEqual(["rowActions.0.params"]);
    expect(refusedAt({ toolbar: [{ name: "button", params: { id: "go", label: "Go", pinned: true } }] })).toEqual([
      "toolbar.0.params",
    ]);
    // A button with no params at all has no id.
    expect(refusedAt({ toolbar: [{ name: "button" }] })).toEqual(["toolbar.0.params.id", "toolbar.0.params.label"]);
  });

  it("leave a name of the host's own alone: its params are its component's", () => {
    expect(
      refusedAt({
        toolbar: [{ name: "export", params: { anything: 1 } }],
        rowActions: [{ name: "mark", params: { label: 5 } }],
      }),
    ).toEqual([]);
  });

  it("hold on every table kind that takes the settings", () => {
    expect(refusedAt({ toolbar: [{ name: "button", params: { label: "No id" } }] }, infiniteTableContract)).toEqual([
      "toolbar.0.params.id",
    ]);
  });
});
