/**
 * The COLUMN STATE of a table's column menu (`columnMenu` in the `table`
 * contract): what the user made of the columns — the order they stand in,
 * the ones hidden and the ones pinned to an edge, by property — applied to
 * the columns the table has, and where it is kept when no store path is
 * bound: the browser's local storage. Pure arithmetic and one guarded pair
 * of storage calls; the hook (use-column-state.ts) decides when.
 *
 * Two rules the arithmetic keeps for everybody:
 *  - a REQUIRED column is never hidden, whatever the state says (a state
 *    kept before the column became required, or written by hand);
 *  - PINNED columns stand at their edge: the ones pinned left first, the
 *    ones pinned right last, each group in the state's order — in the
 *    table and in the menu alike.
 */
import { columnStateSchema, type ColumnPin, type ColumnState } from "@wirework/widget-contracts";

/** Nothing changed: the columns as configured. */
export const NO_COLUMN_STATE: ColumnState = { order: [], hidden: [] };

interface Named {
  property: string;
  /** The column cannot be hidden. */
  required?: boolean | undefined;
}

type Pins = Readonly<Record<string, ColumnPin>>;
const NO_PINS: Pins = {};

/** The columns the state pins, by property. */
export const pinsOf = (state: ColumnState): Pins => state.pinned ?? NO_PINS;

/** The state's own order: the columns it names, as named, then the ones it does not, as they came. */
function namedOrder<Column extends Named>(columns: Column[], state: ColumnState): Column[] {
  if (state.order.length === 0) return columns;
  const place = new Map(state.order.map((property, index) => [property, index]));
  const named = columns
    .filter((column) => place.has(column.property))
    .sort((a, b) => (place.get(a.property) ?? 0) - (place.get(b.property) ?? 0));
  return [...named, ...columns.filter((column) => !place.has(column.property))];
}

/**
 * Every column in the order the state says: the ones it names, as named,
 * then the ones it does not (a column the server added since) as they came
 * — and, of those, the ones pinned left first and the ones pinned right
 * last. A property the table no longer has is skipped.
 */
export function orderedColumns<Column extends Named>(columns: Column[], state: ColumnState): Column[] {
  const ordered = namedOrder(columns, state);
  const pins = pinsOf(state);
  if (!ordered.some((column) => pins[column.property] !== undefined)) return ordered;
  const at = (edge: ColumnPin | undefined) => ordered.filter((column) => pins[column.property] === edge);
  return [...at("left"), ...at(undefined), ...at("right")];
}

/**
 * Every column's property after the SHOWN ones were put into another order
 * where they stand (`moved`: the shown properties, in their new order) —
 * what a grid whose headers are dragged reports. Each place a shown column
 * held takes the next of the new order; a hidden column stays where it is.
 */
export function movedOrder(all: readonly string[], moved: readonly string[]): string[] {
  const among = new Set(moved);
  const next = moved[Symbol.iterator]();
  return all.map((property) => (among.has(property) ? (next.next().value ?? property) : property));
}

/**
 * The SHOWN columns' properties after a dragged column has taken a place
 * before or after another — what `movedOrder` is then given. Nothing
 * (undefined) when that moves nothing: a column beside itself, beside one
 * the table does not show, or to the place it already holds.
 */
export function draggedOrder(
  shown: readonly string[],
  dragged: string,
  target: string,
  place: "before" | "after",
): string[] | undefined {
  if (dragged === target || !shown.includes(dragged)) return undefined;
  const others = shown.filter((property) => property !== dragged);
  const at = others.indexOf(target);
  if (at < 0) return undefined;
  const to = place === "before" ? at : at + 1;
  const next = [...others.slice(0, to), dragged, ...others.slice(to)];
  return next.every((property, index) => property === shown[index]) ? undefined : next;
}

/**
 * HOW FAR INTO THE NEXT COLUMN'S HEADER the pointer must be for a dragged column to pass that column: this much of
 * the header's width, from the edge the dragged column comes to. Early on purpose (the owner's word: at the middle
 * it "swaps too late") — the column gives way as soon as the hand is clearly in it.
 */
export const SWAP_AT = 0.15;

/** How far the pointer must come BACK from where two columns swapped before the same two swap again, in pixels. */
export const SWAP_SLACK = 6;

/** A column the dragged one passed: which, to which side the dragged column went, and where the pointer was. */
export interface ColumnPass {
  property: string;
  towards: "left" | "right";
  x: number;
}

/**
 * Whether a dragged column PASSES the column whose header the pointer is over — `towards` the side that column is
 * on, `header` its header as it is drawn, `x` the pointer.
 *
 * Reached: the pointer is `SWAP_AT` of the header's width into it from the near edge. And — the rule that keeps
 * two columns from swapping back and forth — the column it passed LAST is not passed back at once: once the two
 * have changed places the same pointer is often deep in the other one's header already (a narrow column past a
 * wide one; any two while they still slide), so going back takes the pointer coming back, `SWAP_SLACK` behind
 * where they swapped.
 */
export function passesColumn(
  towards: "left" | "right",
  header: { left: number; width: number },
  x: number,
  target: string,
  last: ColumnPass | undefined,
): boolean {
  const reached =
    towards === "right" ? x > header.left + SWAP_AT * header.width : x < header.left + (1 - SWAP_AT) * header.width;
  if (!reached) return false;
  if (last === undefined || last.property !== target || last.towards === towards) return true;
  return towards === "right" ? x > last.x + SWAP_SLACK : x < last.x - SWAP_SLACK;
}

/**
 * A key per column that STAYS WITH THE COLUMN when the columns are put into another order: its property, counted
 * among the columns of the same property before it ("0:name"; a second column of the same property is "1:name").
 * With such keys a renderer moves a column's cells where it would re-create the cells of a column keyed by its
 * place — and a header that is being dragged must stay the element it was (hooks/use-header-drag.ts).
 */
export function columnKeys(columns: readonly Named[]): string[] {
  const seen = new Map<string, number>();
  return columns.map(({ property }) => {
    const nth = seen.get(property) ?? 0;
    seen.set(property, nth + 1);
    return `${nth}:${property}`;
  });
}

/** The columns the table shows: in the state's order, without the hidden ones — a required one is never among them. */
export function shownColumns<Column extends Named>(columns: Column[], state: ColumnState): Column[] {
  const ordered = orderedColumns(columns, state);
  if (state.hidden.length === 0) return ordered;
  const hidden = new Set(state.hidden);
  return ordered.filter((column) => column.required === true || !hidden.has(column.property));
}

/** The state with one column shown or hidden. */
export function toggledColumn(state: ColumnState, property: string, shown: boolean): ColumnState {
  const others = state.hidden.filter((hidden) => hidden !== property);
  return { ...state, hidden: shown ? others : [...others, property] };
}

/** The state with every column shown, or every one hidden that may be. */
export function toggledColumns(columns: Named[], state: ColumnState, shown: boolean): ColumnState {
  const hidden = shown ? [] : columns.filter((column) => column.required !== true).map((column) => column.property);
  return { ...state, hidden };
}

/**
 * The state with one column moved before or after another. The order is
 * written whole — and left EMPTY when the move brought the columns back to
 * how they are configured, so "nothing changed" has one shape.
 */
export function movedColumn(
  columns: Named[],
  state: ColumnState,
  property: string,
  target: string,
  place: "before" | "after",
): ColumnState {
  const order = orderedColumns(columns, state)
    .map((column) => column.property)
    .filter((other) => other !== property);
  const at = order.indexOf(target);
  if (at < 0 || property === target) return state;
  order.splice(place === "before" ? at : at + 1, 0, property);
  const configured = columns.every((column, index) => column.property === order[index]);
  return { ...state, order: configured ? [] : order };
}

/** The state with one column pinned to an edge, or — no edge — let go. A state that pins nothing does not say so. */
export function pinnedColumn(state: ColumnState, property: string, edge: ColumnPin | undefined): ColumnState {
  const others = Object.entries(pinsOf(state)).filter(([pinned]) => pinned !== property);
  const pinned = Object.fromEntries(edge === undefined ? others : [...others, [property, edge]]);
  const { order, hidden } = state;
  return Object.keys(pinned).length === 0 ? { order, hidden } : { order, hidden, pinned };
}

/**
 * The state after a column was DRAGGED before or after another in the menu:
 * moved there, and pinned as the column it was dropped beside — a column
 * dropped among the pinned ones is one of them, one dragged out of them is
 * let go. (Otherwise the drop would not stay where it was made: a pinned
 * column stands at its edge whatever the order.)
 */
export function droppedColumn(
  columns: Named[],
  state: ColumnState,
  property: string,
  target: string,
  place: "before" | "after",
): ColumnState {
  const moved = movedColumn(columns, state, property, target, place);
  return moved === state ? state : pinnedColumn(moved, property, pinsOf(state)[target]);
}

/** Whether the state changes anything — what Reset is for. */
export const isColumnStateChanged = (state: ColumnState): boolean =>
  state.order.length > 0 || state.hidden.length > 0 || Object.keys(pinsOf(state)).length > 0;

/** The local-storage key of a table's column state: the one configured, or one made from where its rows are. */
export const columnStateKey = (configured: string, rowsPath: string): string =>
  configured !== "" ? configured : `wirework:columns:${rowsPath}`;

/**
 * What local storage holds under the key — nothing changed when there is
 * nothing, when it is not a column state, or when the browser refuses
 * storage (a private window, blocked site data).
 */
export function readColumnState(key: string): ColumnState {
  try {
    const raw = globalThis.localStorage.getItem(key);
    if (raw === null) return NO_COLUMN_STATE;
    const parsed = columnStateSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : NO_COLUMN_STATE;
  } catch {
    return NO_COLUMN_STATE;
  }
}

/** Keeps the state under the key; a state that changes nothing removes it. A refusal is not an error: the state lasts the visit. */
export function writeColumnState(key: string, state: ColumnState): void {
  try {
    if (isColumnStateChanged(state)) globalThis.localStorage.setItem(key, JSON.stringify(state));
    else globalThis.localStorage.removeItem(key);
  } catch {
    // Storage refused: nothing to keep it in.
  }
}
