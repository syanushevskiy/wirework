/**
 * HOW WIDE A SIDE MENU IS (doc/ADR/0025-menu.md) — pure arithmetic over the
 * `menu` contract's limits; measuring, dragging and storing are the hook's.
 *
 * A menu is OPEN at a width between its least and its most, or COLLAPSED to
 * a rail of icons. Its edge is dragged: the width follows the pointer, never
 * past the most; pulled narrower than the least it COLLAPSES — at once, as
 * the owner asked: under its least a menu hides. A collapsed menu pulled out
 * opens — at its least — once the pointer is halfway from the rail to the
 * least, so it need not be dragged the whole way before anything happens,
 * and follows the pointer from the least on. Collapsed, the menu remembers
 * the width it had: that is what a double click opens it at.
 */
import { z } from "zod";

export interface MenuLimits {
  /** The least and the most an open menu is wide, px. */
  min: number;
  max: number;
  /** How wide the collapsed menu is, px. */
  rail: number;
}

export interface MenuState {
  /** The open width, px — kept while the menu is collapsed: what it opens at. */
  width: number;
  collapsed: boolean;
}

/** Which ways the menu's edge can be moved: both, only narrower (it is as wide as it may be), only wider (it is collapsed). */
export type MenuMoves = "both" | "narrower" | "wider";

/** Limits a page may have written carelessly, made sane: the least never under the rail, the most never under the least. */
export function menuLimits(minWidth: number, maxWidth: number, rail: number): MenuLimits {
  const min = Math.max(rail, minWidth);
  return { min, max: Math.max(min, maxWidth), rail };
}

const within = (width: number, { min, max }: MenuLimits): number => Math.min(max, Math.max(min, Math.round(width)));

/** The state a menu starts in: the page's width, inside the limits. */
export const startState = (width: number, limits: MenuLimits): MenuState => ({
  width: within(width, limits),
  collapsed: false,
});

/**
 * Where a drag that would make the menu `proposed` pixels wide leaves it.
 * `before` is the state when the drag began: an OPEN menu collapses as soon
 * as it would be narrower than its least; a COLLAPSED one opens halfway out
 * of the rail. Its width is what a menu collapsed by this drag opens at later.
 */
export function draggedTo(proposed: number, before: MenuState, limits: MenuLimits): MenuState {
  const opensAt = before.collapsed ? (limits.rail + limits.min) / 2 : limits.min;
  if (proposed < opensAt) return { width: before.width, collapsed: true };
  return { width: within(proposed, limits), collapsed: false };
}

/** A double click on the edge, or Enter on it: collapse an open menu, open a collapsed one at the width it had. */
export const toggled = (state: MenuState): MenuState => ({ width: state.width, collapsed: !state.collapsed });

/**
 * An arrow key on the edge, `by` pixels (negative = narrower): an open menu
 * at its least collapses on a step narrower, a collapsed one opens — at the
 * width it had, as a double click opens it — on a step wider.
 */
export function stepped(state: MenuState, by: number, limits: MenuLimits): MenuState {
  if (state.collapsed) return by > 0 ? toggled(state) : state;
  if (by < 0 && state.width <= limits.min) return { width: state.width, collapsed: true };
  return { width: within(state.width + by, limits), collapsed: false };
}

export function movesOf(state: MenuState, limits: MenuLimits): MenuMoves {
  if (state.collapsed) return "wider";
  return state.width >= limits.max ? "narrower" : "both";
}

/** How wide the menu is on the page now. */
export const shownWidth = (state: MenuState, limits: MenuLimits): number =>
  state.collapsed ? limits.rail : state.width;

const storedSchema = z.object({ width: z.number().finite(), collapsed: z.boolean() });

/**
 * What local storage holds, read as DATA (another tab, an older version or
 * a person may have written it): anything that is not a state is no state,
 * and a width outside today's limits is brought inside them.
 */
export function readState(text: string | null, limits: MenuLimits): MenuState | undefined {
  if (text === null) return undefined;
  try {
    const stored = storedSchema.safeParse(JSON.parse(text));
    return stored.success ? { width: within(stored.data.width, limits), collapsed: stored.data.collapsed } : undefined;
  } catch {
    return undefined;
  }
}

/** The name a menu's state is kept under. */
export const stateKeyOf = (name: string): string => `wirework:menu:${name}`;

/** What local storage holds under the key — nothing where there is no storage (a private window, blocked site data). */
export function loadState(key: string, limits: MenuLimits): MenuState | undefined {
  try {
    return readState(globalThis.localStorage.getItem(key), limits);
  } catch {
    return undefined;
  }
}

export function saveState(key: string, state: MenuState): void {
  try {
    globalThis.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage refused: nothing to keep it in.
  }
}
