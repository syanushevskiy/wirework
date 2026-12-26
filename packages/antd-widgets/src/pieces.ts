/**
 * An application's PIECES for the tables and the menu
 * (doc/ADR/0029-client-pages-in-pieces.md): the typed helpers that make a
 * piece for one of the standard kinds' extension points — a table's cell,
 * toolbar item or row action, the menu's icon — and what a widget of one
 * contract kind finds among the pieces an application collected.
 *
 * The points are the contracts' (`@wirework/widget-contracts`); what a
 * piece's component is given is this implementation's (`TableCellProps`…).
 */
import type { ComponentType } from "react";
import { extensionOf, type Piece, type Pieces } from "@wirework/schema";
import { MENU_ICONS, TABLE_CELLS, TABLE_ROW_ACTIONS, TABLE_TOOLBAR_ITEMS } from "@wirework/widget-contracts";
import type { TableRowAction, TableRowActions } from "./hooks/use-row-actions";
import type { TableCellRenderer, TableCellRenderers } from "./hooks/use-table-cell";
import type { TableToolbarItem, TableToolbarItems } from "./hooks/use-table-toolbar";

const cells = extensionOf<TableCellRenderer>(TABLE_CELLS);
const toolbarItems = extensionOf<TableToolbarItem>(TABLE_TOOLBAR_ITEMS);
const rowActions = extensionOf<TableRowAction>(TABLE_ROW_ACTIONS);
const menuIcons = extensionOf<ComponentType>(MENU_ICONS);

/** A piece that is a component, under the name a page writes. */
export interface ComponentPiece<C> {
  name: string;
  /** One line the builder and a catalog show. */
  description: string;
  component: C;
}

/** A piece that may stand in a STANDARD name's place (`replaces: "refresh"`), for every widget or for some kinds. */
export interface ReplacingPiece<C> extends ComponentPiece<C> {
  replaces?: string;
  widgets?: readonly string[];
}

/** A table's cell of the application's own: `cell: { kind: "custom", name }`. */
export const defineTableCell = ({ component, ...piece }: ComponentPiece<TableCellRenderer>): Piece<TableCellRenderer> =>
  cells.define({ ...piece, value: component });

/** A tool of the application's own in the bar above a table: `toolbar: [{ name }]`. */
export const defineTableToolbarItem = ({
  component,
  ...piece
}: ReplacingPiece<TableToolbarItem>): Piece<TableToolbarItem> => toolbarItems.define({ ...piece, value: component });

/** An action of the application's own on every row of a table: `rowActions: [{ name }]`. */
export const defineTableRowAction = ({ component, ...piece }: ReplacingPiece<TableRowAction>): Piece<TableRowAction> =>
  rowActions.define({ ...piece, value: component });

/** An icon of the application's own for a menu's items: `icon` of an item. */
export const defineMenuIcon = ({ component, ...piece }: ComponentPiece<ComponentType>): Piece<ComponentType> =>
  menuIcons.define({ ...piece, value: component });

/** What the tables of one contract kind find among an application's pieces, by the names a page writes. */
export const tablePieces = (
  pieces: Pieces,
  kind: string,
): { cells: TableCellRenderers; toolbar: TableToolbarItems; rowActions: TableRowActions } => ({
  cells: cells.byName(pieces, kind),
  toolbar: toolbarItems.byName(pieces, kind),
  rowActions: rowActions.byName(pieces, kind),
});

/** The icons a menu finds among an application's pieces, by name. */
export const menuIconPieces = (pieces: Pieces, kind: string): Readonly<Record<string, ComponentType>> =>
  menuIcons.byName(pieces, kind);
