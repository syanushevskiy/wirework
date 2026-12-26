/**
 * WHEN the columns slide (column-slide.ts): whoever is about to change the
 * columns' order calls `remember(root, to)` first — where every column
 * stands is kept, with the order they are about to come to —, and once THAT
 * order is on the page the columns that moved slide from there. A layout
 * effect, so the columns are drawn where they stood before the browser
 * paints them anywhere else: nothing jumps.
 *
 * What was remembered is for that one change. An order that comes instead
 * (the change was taken back before it was drawn; somebody else changed the
 * columns) is not slid to from places that are no longer true.
 */
import { useCallback, useLayoutEffect, useRef } from "react";
import { columnLefts, slideColumns } from "../column-slide";

/** Remember where the columns of the table under `root` stand, for their slide to the order `to` (as one text). */
export type RememberColumns = (root: Element, to: string) => void;

export function useColumnSlide(
  /** The order the columns stand in, as one text: the slide follows its change, and nothing else's. */
  order: string,
): RememberColumns {
  const remembered = useRef<{ root: Element; lefts: Map<string, number>; to: string } | undefined>(undefined);

  useLayoutEffect(() => {
    const before = remembered.current;
    remembered.current = undefined;
    if (before !== undefined && before.to === order && before.root.isConnected) slideColumns(before.root, before.lefts);
  }, [order]);

  return useCallback((root, to) => {
    remembered.current = { root, lefts: columnLefts(root), to };
  }, []);
}
