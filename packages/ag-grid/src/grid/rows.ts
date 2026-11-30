/**
 * The rows AG Grid is given — pure, no grid in it.
 *
 * The grid runs on its CLIENT-SIDE row model and is handed one record per
 * row of the list: the store's rows where they are held, and a BLANK record
 * for every row of a windowed list that is not — so the grid's scrollbar
 * spans the whole list while the store holds a slice of it. The grid renders
 * a couple of dozen of them either way; a blank row says that its row is not
 * there yet (`loadingText`), until the slice arrives and the place holds a row.
 *
 * Records keep their identity between two lists wherever the row behind them
 * did: the grid compares records to know which rows changed, and a list of
 * thousands whose slice moved by a batch changes a few hundred of them.
 */
import type { TableRow } from "@wirework/widget-contracts";
import type { RenderedRow } from "@wirework/antd-widgets/table-kit";

/** One row of the grid: where it is in the WHOLE list, and the row held there — none for a blank one. */
export interface GridRow {
  /** The grid's row id: the row's key, or a name of the place for a blank row. */
  id: string;
  /** The row's place in the whole list, from 0. */
  index: number;
  rendered: RenderedRow | undefined;
}

/** The height of a row of one line and of a header of one, px — what the grid is told. (Cells that wrap and a title that wraps make their own.) */
export const ROW_HEIGHT = 32;
export const HEADER_HEIGHT = 36;

/** A blank row's id: the name of its place — a name no row key is expected to be. */
const blankId = (index: number): string => `ww-blank-${index}`;

/** The blank records made so far, by place: one object per place, for ever — an unchanged blank row is the same record. */
const blanks: GridRow[] = [];
function blankAt(index: number): GridRow {
  return (blanks[index] ??= { id: blankId(index), index, rendered: undefined });
}

/**
 * The record last made for a row: kept while the row, its key, its place in the list AND its place among the rows
 * held are the same. The last matters: a slice that drops its first batch keeps the row objects and their places
 * in the list, but every row is then two hundred places earlier among the rows held — which is what the cell
 * selection counts from.
 */
const made = new WeakMap<TableRow, GridRow>();
function recordOf(rendered: RenderedRow, index: number, id: string): GridRow {
  const last = made.get(rendered.row);
  if (last?.id === id && last.index === index && last.rendered?.index === rendered.index) return last;
  const record = { id, index, rendered };
  made.set(rendered.row, record);
  return record;
}

/**
 * The grid's rows: the rows held (`rendered`), which begin `offset` rows
 * into a list of `count` — every other place blank. A list that is not
 * windowed holds all it shows: `offset` 0, `count` the rows held.
 *
 * Two rows with one key (a list keyed by the wrong property) would be one
 * row to the grid: the second gets its place added to its id.
 */
export function gridRows(rendered: RenderedRow[], offset: number, count: number): GridRow[] {
  const all = Math.max(count, offset + rendered.length);
  const seen = new Set<string>();
  const rows: GridRow[] = [];
  for (let index = 0; index < all; index += 1) {
    const held = index >= offset ? rendered[index - offset] : undefined;
    if (held === undefined) {
      const blank = blankAt(index);
      seen.add(blank.id);
      rows.push(blank);
      continue;
    }
    const id = seen.has(held.key) ? `${held.key}~${index}` : held.key;
    seen.add(id);
    rows.push(recordOf(held, index, id));
  }
  return rows;
}

/**
 * How tall the grid's box is while it is as tall as its rows (`heightMode:
 * "max"`): the header, the rows — room for an "empty" line when there are
 * none — and the line under them, at most `most`.
 */
export function naturalHeight(
  /** How tall the rows are together, px: `count × ROW_HEIGHT` while every row is one line. */
  rowsHeight: number,
  most: number,
  statusHeight: number,
  headerHeight: number = HEADER_HEIGHT,
): number {
  // Three pixels: the grid's own border, top and bottom, and the line under its header.
  return Math.min(most, headerHeight + Math.max(rowsHeight, EMPTY_ROWS * ROW_HEIGHT) + statusHeight + GRID_LINES);
}

/** The room a list without rows keeps to say so, in rows; and the grid's own lines around its rows, px. */
const EMPTY_ROWS = 3;
const GRID_LINES = 3;

/**
 * The height a SIDEWAYS scrollbar takes under the rows, px: a scrollbar
 * `thickness` px thick is there while the columns need more than the box is
 * wide — nothing where scrollbars are drawn over the content (thickness 0),
 * and nothing for a box not laid out yet.
 */
export const sidewaysBar = (boxWidth: number, needs: number, thickness: number): number =>
  boxWidth > 0 && boxWidth < needs ? thickness : 0;

/** What the filter row adds to the header, px: a control under every title (`filterRow`). */
export const FILTER_ROW_HEIGHT = 32;

/** One rendered row as the grid places it: its place in the list, where it begins and how tall it is, px. */
export interface PlacedRow {
  index: number;
  top: number;
  height: number;
}

/**
 * Where a list stands whose rows are NOT one height (`wrapCells`: a row is
 * as tall as its longest cell) — from the rows the grid has rendered, which
 * it placed itself: the first and the last row in view, of a view from
 * `top`, `height` px tall. Nothing when no rendered row is in view (the grid
 * has not laid its rows out yet).
 */
export function rowsInView(
  placed: readonly PlacedRow[],
  top: number,
  height: number,
): { first: number; last: number } | undefined {
  let first: number | undefined;
  let last: number | undefined;
  for (const row of placed) {
    // Half a pixel of slack: a view scrolled TO a row may land a hair above it.
    if (row.top + row.height <= top + 0.5 || row.top >= top + height) continue;
    first = first === undefined ? row.index : Math.min(first, row.index);
    last = last === undefined ? row.index : Math.max(last, row.index);
  }
  return first === undefined || last === undefined ? undefined : { first, last };
}
