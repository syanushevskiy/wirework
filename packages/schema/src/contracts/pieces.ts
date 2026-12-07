/**
 * Pieces — what an application adds to Wirework, one registered thing at a
 * time (doc/ADR/0029-client-pages-in-pieces.md): a widget, an action, a
 * predicate, an appearance, or an EXTENSION of a widget — a table's cell,
 * toolbar item, row action or menu filter; the menu's icon.
 *
 * A piece is data with one name and one sort. The sort of a page's own
 * thing is its folder's word (`actions`); the sort of an extension is the
 * id of the POINT it is made for (`table/cells`), which the package that
 * owns the widget's contract declares once, here as data.
 *
 * Types and two small readers only: collecting the lists and registering
 * what they hold is the engine's (`collectPieces`, `registerPieces`).
 */

/** A point's id: `<widget>/<point>`, both kebab-case — `table/cells`. */
export const EXTENSION_POINT_ID = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

/** A place where a widget takes what an application registers by name. */
export interface ExtensionPoint {
  /** `<widget>/<point>`: the folder its pieces are filed in and the group they are listed under. */
  id: string;
  /** One line a catalog shows. */
  description: string;
  /** The contract kinds whose widgets read the point. */
  acceptedBy: readonly string[];
  /** The names the library fills already: an application's piece takes one only by saying `replaces`. */
  standard: readonly string[];
}

/** Declares a point. Identity: the declaration is data, checked where pieces are collected. */
export const defineExtensionPoint = (point: ExtensionPoint): ExtensionPoint => point;

/** The widget a point belongs to: `table` of `table/cells`. */
export const pointGroup = (id: string): string => id.slice(0, id.indexOf("/"));

export interface Piece<V = unknown> {
  /** `widgets`, `actions`, `predicates`, `appearances` — or, for an extension, its point's id. */
  sort: string;
  /** What a page's JSON says to use the piece. Stored in pages and in people's own views: never changed. */
  name: string;
  /** One line the builder and a catalog show. */
  description: string;
  value: V;
  /** An extension's point. */
  point?: ExtensionPoint;
  /** An extension that stands in a STANDARD name's place (`refresh`): widgets find it under that name. */
  replaces?: string;
  /** The contract kinds the piece is for; every widget that reads the point when absent. */
  widgets?: readonly string[];
}

/** Where a piece may be used: every page, one page, or what one template of that page shows. */
export type PieceScope = { common: true } | { page: string; template?: string };

export interface CollectedPiece<V = unknown> extends Piece<V> {
  scope: PieceScope;
}

/** Every piece of an application, collected from its lists: what the registries and the widgets' factories read. */
export interface Pieces {
  entries: readonly CollectedPiece[];
  /** The scope of a piece, by its sort and name; `undefined` for a name no list holds. */
  scopeOf(sort: string, name: string): PieceScope | undefined;
}

/** One sort's pieces, typed: how they are made and how they are read back from what was collected. */
export function piecesOf<V>(sort: string) {
  return {
    sort,
    define: (piece: Omit<Piece<V>, "sort">): Piece<V> => ({ sort, ...piece }),
    // The one cast: a piece of this sort is made by `define` above, with a value of this type.
    from: (pieces: Pieces): readonly CollectedPiece<V>[] =>
      pieces.entries.filter((entry) => entry.sort === sort) as CollectedPiece<V>[],
  };
}

/** A point's pieces, typed — and what a widget of one contract kind finds, by name. */
export function extensionOf<V>(point: ExtensionPoint) {
  const { define, from } = piecesOf<V>(point.id);
  return {
    point,
    define: (piece: Omit<Piece<V>, "sort" | "point">): Piece<V> => define({ ...piece, point }),
    from,
    /** By the name a page writes: a replacement under the standard name it takes, for the widgets it is for. */
    byName: (pieces: Pieces, kind: string): Readonly<Record<string, V>> =>
      Object.fromEntries(
        from(pieces)
          .filter((piece) => piece.widgets === undefined || piece.widgets.includes(kind))
          .map((piece) => [piece.replaces ?? piece.name, piece.value]),
      ),
  };
}
