/**
 * THE KEYBOARD'S PLACE AND THE EYE'S while cells come and go in edit mode (doc/ADR/0026-customization-ux.md,
 * "The keyboard and a screen reader"), the same in every layout engine:
 *
 *  - a cell taken off the page took the focus with it — the button pressed was its own —: the focus goes on to the
 *    same button of the next cell, so the keyboard takes off several in a row and is never back at the page's top;
 *  - a cell that ARRIVED — added, or shown again — may be anywhere on a long page: it is scrolled into view, marked
 *    (`data-arrived`, styles.css) until the next change, and its own tools hold the focus. So is the container a person
 *    comes back to from the layout inside it: there the focus is on the button that led in.
 *
 * What is looked for is the page's own chrome and cells, never an engine's elements: a library builds its DOM when it
 * likes, so a cell just come is waited for, frame by frame.
 */
import { useCallback, useEffect, useRef, type RefObject } from "react";
import type { ResolvedCell } from "@wirework/engine";

/** A cell that came to the page, or was come back to; a new object each time, also when the same cell comes again. */
export interface ArrivedCell {
  cellId: string;
  /** Come back to from the layout it holds there. */
  layoutPath?: string;
}

/** Frames a layout library may take to build a cell that came: about a second. */
const PATIENCE = 60;

const removeButtons = (root: HTMLElement): HTMLButtonElement[] => [
  ...root.querySelectorAll<HTMLButtonElement>('.ww-cell-actions [data-testid="cell-remove"]'),
];

/** `onRemoveCell` that hands the focus on, once the cell is gone, to the next cell's button of the same kind. */
export function useRemovalFocus(
  root: RefObject<HTMLElement | null>,
  cells: readonly ResolvedCell[],
  onRemoveCell: ((cellId: string) => void) | undefined,
): ((cellId: string) => void) | undefined {
  const leaving = useRef<{ cellId: string; index: number } | undefined>(undefined);
  const remove = useCallback(
    (cellId: string) => {
      const index =
        root.current === null
          ? -1
          : removeButtons(root.current).findIndex((button) => button.dataset["cell"] === cellId);
      leaving.current = { cellId, index };
      onRemoveCell?.(cellId);
    },
    [root, onRemoveCell],
  );
  useEffect(() => {
    const left = leaving.current;
    if (left === undefined || cells.some((cell) => cell.key === left.cellId)) return;
    leaving.current = undefined;
    // The layout library has let go of the cell's element on the next frame.
    requestAnimationFrame(() => {
      const page = root.current;
      if (page === null) return;
      const buttons = removeButtons(page);
      (buttons[Math.min(Math.max(left.index, 0), buttons.length - 1)] ?? page).focus();
    });
  }, [root, cells]);
  return onRemoveCell === undefined ? undefined : remove;
}

/** Where a cell is seen: its place in the layout — or, in a tab that is not the open one, its tools in the tab. */
function placeOf(root: HTMLElement, cellId: string): HTMLElement | undefined {
  const name = CSS.escape(cellId);
  const tools = root.querySelector(`.ww-cell-actions [data-cell="${name}"]`)?.closest<HTMLElement>(".ww-cell-actions");
  const cell = root.querySelector<HTMLElement>(`.ww-cell[data-cell="${name}"]`);
  const place = cell?.parentElement?.closest<HTMLElement>(`[data-cell="${name}"]`) ?? cell;
  return [place, tools].find((element) => element != null && element.getClientRects().length > 0) ?? undefined;
}

/** Whether the person went on to something else since `before` had the focus: a dialog over the page, or a field. */
function isElsewhere(root: HTMLElement | null, before: Element | null): boolean {
  const now = document.activeElement;
  if (now === null || now === before) return false;
  const dialog = now.closest('[role="dialog"]');
  return (
    (dialog !== null && !dialog.contains(root)) ||
    now.matches('input, textarea, select, [contenteditable]:not([contenteditable="false"])')
  );
}

/**
 * Leads the eye and the keyboard to the cell that came. Nothing while the page is out of reach (its text in its place).
 * While the engine's library is on its way (`isWaiting`) no cell stands anywhere: it is led to when the library is
 * there — and only marked when the person has gone on to something else by then, whose next letter it would take.
 */
export function useArrival(
  root: RefObject<HTMLElement | null>,
  arrived: ArrivedCell | undefined,
  isWaiting: boolean,
): void {
  const waited = useRef<{ arrived: ArrivedCell; focus: Element | null } | undefined>(undefined);
  useEffect(() => {
    if (arrived !== undefined && isWaiting) waited.current = { arrived, focus: document.activeElement };
  }, [arrived, isWaiting]);
  useEffect(() => {
    if (arrived === undefined || isWaiting || root.current === null || root.current.closest("[inert]") !== null)
      return undefined;
    let place: HTMLElement | undefined;
    let frame = 0;
    const look = (left: number): void => {
      place = root.current === null ? undefined : placeOf(root.current, arrived.cellId);
      if (place === undefined) {
        if (left > 0) frame = requestAnimationFrame(() => look(left - 1));
        return;
      }
      place.setAttribute("data-arrived", "true");
      const before = waited.current?.arrived === arrived ? waited.current : undefined;
      if (before !== undefined && isElsewhere(root.current, before.focus)) return;
      place.scrollIntoView({ block: "center" });
      const { cellId, layoutPath } = arrived;
      const tools = `.ww-cell-actions [data-cell="${CSS.escape(cellId)}"]`;
      const door = layoutPath === undefined ? undefined : `${tools}[data-layout="${CSS.escape(layoutPath)}"]`;
      const tool = [door, `${tools}:enabled`]
        .map((selector) => (selector === undefined ? null : root.current?.querySelector<HTMLElement>(selector)))
        .find((element) => element != null);
      tool?.focus({ preventScroll: true });
    };
    frame = requestAnimationFrame(() => look(PATIENCE));
    return () => {
      cancelAnimationFrame(frame);
      place?.removeAttribute("data-arrived");
    };
  }, [root, arrived, isWaiting]);
}
