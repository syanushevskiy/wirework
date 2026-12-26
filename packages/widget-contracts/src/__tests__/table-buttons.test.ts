/**
 * The standard `button` is held to its params WHERE THE PAGE IS CHECKED: a
 * table's template that describes one wrongly is refused with the place —
 * so boot, Import and a builder say it, and the button is never silently
 * missing. A name of the host's own keeps its params to itself.
 */
import { describe, expect, it } from "vitest";
import { infiniteTableContract } from "../infinite-table";
import { MORE_ACTIONS, rowMenuSchema, tableContract } from "../table";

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

describe("a row's standard menu — its three dots", () => {
  const items = [
    { id: "archive", label: "Archive", icon: "download" },
    { id: "remove", label: "Remove", danger: true, confirm: "Remove it?" },
  ];

  it("is accepted as the contract describes it, and says More actions unless the page says otherwise", () => {
    expect(refusedAt({ rowActions: [{ name: "menu", params: { items } }] })).toEqual([]);
    expect(refusedAt({ rowActions: [{ name: "menu", params: { items, label: "Invoice", pinned: true } }] })).toEqual(
      [],
    );
    expect(rowMenuSchema.parse({ items })).toMatchObject({ label: "More actions", pinned: false });
    expect(rowMenuSchema.parse({ items, label: "Invoice actions" }).label).toBe("Invoice actions");
    expect(MORE_ACTIONS).toBe("More actions");
  });

  it("is refused where it is wrong: no items, none at all, an item as no button is, two items one id", () => {
    expect(refusedAt({ rowActions: [{ name: "menu" }] })).toEqual(["rowActions.0.params.items"]);
    expect(refusedAt({ rowActions: [{ name: "menu", params: { items: [] } }] })).toEqual(["rowActions.0.params.items"]);
    expect(refusedAt({ rowActions: [{ name: "menu", params: { items: [{ label: "No id" }] } }] })).toEqual([
      "rowActions.0.params.items.0.id",
    ]);
    expect(
      refusedAt({ rowActions: [{ name: "menu", params: { items: [{ id: "go", label: "Go", icon: "rocket" }] } }] }),
    ).toEqual(["rowActions.0.params.items.0.icon"]);
    // An item is a button's words, not a row button: it is not pinned by itself.
    expect(
      refusedAt({ rowActions: [{ name: "menu", params: { items: [{ id: "go", label: "Go", pinned: true }] } }] }),
    ).toEqual(["rowActions.0.params.items.0"]);
    expect(refusedAt({ rowActions: [{ name: "menu", params: { items: [items[0], items[0]] } }] })).toEqual([
      "rowActions.0.params.items.1.id",
    ]);
    expect(refusedAt({ rowActions: [{ name: "menu", params: { items, label: "" } }] })).toEqual([
      "rowActions.0.params.label",
    ]);
  });

  it("is a row's: the bar has no such tool, and a name like it there is the host's own", () => {
    expect(refusedAt({ toolbar: [{ name: "menu", params: { anything: 1 } }] })).toEqual([]);
  });

  it("lets a row be its link and cells wait for a key — neither, as a table comes", () => {
    const plain = tableContract.viewModel.parse(template({}));
    expect(plain.rowLink).toBe("");
    expect(plain.cellSelectionKey).toBe("none");
    expect(refusedAt({ rowLink: "name", cellSelectionKey: "modifier" })).toEqual([]);
    expect(refusedAt({ rowLink: "name", cellSelectionKey: "modifier" }, infiniteTableContract)).toEqual([]);
    expect(refusedAt({ cellSelectionKey: "alt" })).toEqual(["cellSelectionKey"]);
    expect(refusedAt({ rowLink: 5 })).toEqual(["rowLink"]);
  });

  it("names the three dots of the column menu by a setting, More actions unless the page says otherwise", () => {
    expect(tableContract.viewModel.parse(template({})).moreActionsText).toBe("More actions");
    expect(tableContract.viewModel.parse(template({ moreActionsText: "Pin" })).moreActionsText).toBe("Pin");
    expect(refusedAt({ moreActionsText: "" })).toEqual(["moreActionsText"]);
    expect(infiniteTableContract.viewModel.parse(template({})).moreActionsText).toBe("More actions");
  });
});
