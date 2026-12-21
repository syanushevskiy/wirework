/**
 * COLUMNS SLIDE to their new places when their order changes under a drag
 * (hooks/use-header-drag.ts; doc/ADR/0007-row-window-and-header-filters.md,
 * "A header is dragged"): the column that stood on the left moves to the
 * right and the one on the right to the left, instead of the two jumping.
 *
 * The browser's own way to do it, in two steps the hook calls in order:
 * where every column's header stands is remembered BEFORE the change
 * (`columnLefts`); after it, each column that stands elsewhere is drawn
 * where it stood and let go — its header and every cell of it the table
 * renders move as one (`slideColumns`). A column is found whole by its
 * property: its header says `data-head-property`, its cells `data-property`.
 *
 * DOM only, no React: the hook (use-column-slide.ts) decides when.
 */

/** How long a column takes to reach its place. */
const SLIDE_MS = 180;

/** What the slide's animations are called: a new slide takes over from one still on its way, and a test finds them. */
export const COLUMN_SLIDE = "ww-column-slide";

const HEADERS = "th[data-head-property]";
const CELLS = "td[data-property]";

const propertyOf = (cell: Element): string =>
  cell.getAttribute("data-head-property") ?? cell.getAttribute("data-property") ?? "";

/**
 * Where every column's header stands now, by property — as it is DRAWN: a column still sliding is where the eye
 * sees it, so a slide that begins before the last one ended goes on from there.
 */
export function columnLefts(root: Element): Map<string, number> {
  const lefts = new Map<string, number>();
  for (const header of root.querySelectorAll(HEADERS)) {
    lefts.set(propertyOf(header), header.getBoundingClientRect().left);
  }
  return lefts;
}

/** Whoever asked their system for less motion gets the columns in their places at once. */
const reducedMotion = (): boolean => globalThis.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;

/**
 * Let every column that no longer stands where `from` says slide from there to where it stands now. Nothing where
 * nothing moved, where motion is not wanted, and where the page cannot animate (a test's page that draws nothing):
 * the columns are in their places either way.
 */
export function slideColumns(root: Element, from: ReadonlyMap<string, number>): void {
  if (typeof root.getAnimations !== "function" || typeof root.animate !== "function") return;
  // A slide still on its way is ended first: a column is then measured where it STANDS, not where it is drawn.
  for (const animation of root.getAnimations({ subtree: true })) {
    if (animation.id === COLUMN_SLIDE) animation.cancel();
  }
  if (reducedMotion()) return;
  const headers = [...root.querySelectorAll(HEADERS)];
  const shifts = new Map<string, number>();
  for (const header of headers) {
    const property = propertyOf(header);
    const stood = from.get(property);
    const shift = stood === undefined ? 0 : stood - header.getBoundingClientRect().left;
    if (Math.abs(shift) >= 1) shifts.set(property, shift);
  }
  if (shifts.size === 0) return;
  for (const cell of [...headers, ...root.querySelectorAll(CELLS)]) {
    const shift = shifts.get(propertyOf(cell));
    if (shift === undefined) continue;
    const slide = cell.animate([{ transform: `translateX(${shift}px)` }, { transform: "translateX(0)" }], {
      duration: SLIDE_MS,
      easing: "ease-out",
    });
    slide.id = COLUMN_SLIDE;
  }
}
