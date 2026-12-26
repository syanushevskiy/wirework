/**
 * An application's pieces for the tables and the menu
 * (doc/ADR/0029-client-pages-in-pieces.md): the helpers make a piece for a
 * standard kind's extension point, and every widget is handed what was made
 * for the points it reads — a replacement under the standard name it takes,
 * for the kinds it is for.
 */
import { describe, expect, it } from "vitest";
import { collectPieces, definePieces } from "@wirework/engine";
import { infiniteTableContract, tableContract } from "@wirework/widget-contracts";
import {
  antdTable,
  antdWidgets,
  createAntdWidgets,
  defineMenuIcon,
  defineTableCell,
  defineTableRowAction,
  defineTableToolbarItem,
} from "../index";
import { menuIconPieces, tablePieces } from "../pieces";

const Cell = () => null;
const Tool = () => null;
const Reload = () => null;
const Action = () => null;
const Icon = () => null;

const pieces = collectPieces(
  [
    definePieces({
      common: true,
      extends: {
        table: [
          defineTableCell({ name: "common-amount", description: "An amount", component: Cell }),
          defineTableToolbarItem({ name: "common-export", description: "Export", component: Tool }),
          defineTableToolbarItem({
            name: "common-refresh",
            description: "The application's own Reload",
            component: Reload,
            replaces: "refresh",
            widgets: [infiniteTableContract.kind],
          }),
          defineTableRowAction({ name: "common-remind", description: "Remind", component: Action }),
        ],
        menu: [defineMenuIcon({ name: "common-invoice", description: "An invoice", component: Icon })],
      },
    }),
  ],
  { services: {}, layout: 1 },
);

describe("an application's pieces for the tables and the menu", () => {
  it("are found by the names a page writes, a replacement only by the kinds it is for", () => {
    expect(tablePieces(pieces, tableContract.kind)).toEqual({
      cells: { "common-amount": Cell },
      toolbar: { "common-export": Tool },
      rowActions: { "common-remind": Action },
    });
    expect(tablePieces(pieces, infiniteTableContract.kind).toolbar).toEqual({
      "common-export": Tool,
      refresh: Reload,
    });
    expect(menuIconPieces(pieces, "menu")).toEqual({ "common-invoice": Icon });
  });

  it("give a host the same widgets, the tables made anew with them", () => {
    const widgets = createAntdWidgets({ pieces });
    expect(widgets.map((widget) => widget.type)).toEqual(antdWidgets.map((widget) => widget.type));
    expect(widgets).not.toContain(antdTable);
    expect(antdWidgets).toContain(antdTable);
  });
});
