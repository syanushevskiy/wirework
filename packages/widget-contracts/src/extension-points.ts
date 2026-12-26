/**
 * The EXTENSION POINTS of the standard kinds
 * (doc/ADR/0029-client-pages-in-pieces.md): where a widget takes what an
 * application registers by name. Declared here, by the package that owns
 * the contracts — never by one implementation —, so every table library
 * reads the same points and an application's pieces serve them all.
 *
 * A point's id is `<widget>/<point>`: the folder an application files its
 * pieces in (`table/cells/`) and the group it lists them under
 * (`extends.table`).
 */
import { defineExtensionPoint } from "@wirework/schema";
import { ROW_ACTIONS, TOOLBAR_ITEMS } from "./table";

/** A cell no standard cell kind can show: `cell: { kind: "custom", name }` of a column or a fact. */
export const TABLE_CELLS = defineExtensionPoint({
  id: "table/cells",
  description: "What a table shows in a cell no standard cell kind can",
  acceptedBy: ["table", "infinite-table", "descriptions"],
  standard: [],
});

/** A tool in the bar above a table: `toolbar: [{ name }]`. */
export const TABLE_TOOLBAR_ITEMS = defineExtensionPoint({
  id: "table/toolbar-items",
  description: "A tool in the bar above a table",
  acceptedBy: ["table", "infinite-table"],
  standard: TOOLBAR_ITEMS,
});

/** An action on every row of a table: `rowActions: [{ name }]`. */
export const TABLE_ROW_ACTIONS = defineExtensionPoint({
  id: "table/row-actions",
  description: "An action on every row of a table",
  acceptedBy: ["table", "infinite-table"],
  standard: ROW_ACTIONS,
});

/** An icon a menu's item names: `icon` of an item. The standard icons are each implementation's own. */
export const MENU_ICONS = defineExtensionPoint({
  id: "menu/icons",
  description: "An icon a menu's item shows",
  acceptedBy: ["menu"],
  standard: [],
});
