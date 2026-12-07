/**
 * ONE WIDGET ALONE (doc/ADR/0027-one-widget-alone.md): which of the page's cells is shown by itself, and the
 * keyboard's place while it is. A cell's "Show alone" button shows that cell alone across the page; the same button,
 * the bar's "Show all widgets" or Escape bring the page back. Never while the page is edited — a layout is edited
 * whole, and an edit forgets the choice —, and a cell the page no longer has lets the page show whole again.
 */
import { useCallback, useEffect, useState } from "react";
import type { ResolvedCell } from "@wirework/engine";

export interface CellFocus {
  /** The cell shown alone; undefined while the page shows every cell. */
  focused: ResolvedCell | undefined;
  /** Show this cell alone — or, pressed on the cell shown alone, every cell again. */
  toggle: (key: string) => void;
  /** Every cell again. */
  showAll: () => void;
}

/** A cell's "Show alone" button, found to give the keyboard back to it when the page shows whole again. */
const focusButtonOf = (key: string) =>
  document.querySelector<HTMLElement>(`[data-testid="cell-focus"][data-cell="${CSS.escape(key)}"]`);

/** A key a control of the widget answers itself: Escape there closes ITS menu or clears ITS field, not the page. */
const ownedByControl = (target: EventTarget | null): boolean =>
  target instanceof HTMLElement &&
  (target.matches("input, textarea, select, [contenteditable='true']") ||
    target.closest("[aria-expanded='true'], [role='dialog'], [role='menu'], [role='listbox']") !== null);

export function useCellFocus(cells: readonly ResolvedCell[], enabled: boolean, exitId: string): CellFocus | undefined {
  const [key, setKey] = useState<string | undefined>(undefined);
  // An edit forgets the choice: the page is edited whole, and shows whole after it.
  if (!enabled && key !== undefined) setKey(undefined);
  const focused = enabled && key !== undefined ? cells.find((cell) => cell.key === key) : undefined;

  const toggle = useCallback((next: string) => setKey((current) => (current === next ? undefined : next)), []);
  const showAll = useCallback(() => setKey(undefined), []);

  // The keyboard's place: on the bar's "Show all widgets" while one cell is shown alone; back on that cell's button
  // when the page shows whole again — never lost to the top of the page.
  const shownAlone = focused?.key;
  useEffect(() => {
    if (shownAlone === undefined) return undefined;
    document.getElementById(exitId)?.focus();
    return () => {
      // The page's cells are back in the DOM on the next frame.
      requestAnimationFrame(() => focusButtonOf(shownAlone)?.focus());
    };
  }, [shownAlone, exitId]);

  // Escape shows every cell again — unless a control of the widget answers it (a field, an open menu, a dialog).
  useEffect(() => {
    if (shownAlone === undefined) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || ownedByControl(event.target)) return;
      setKey(undefined);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [shownAlone]);

  return enabled ? { focused, toggle, showAll } : undefined;
}
