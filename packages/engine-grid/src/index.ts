/**
 * The column grid two layout engines share (@wirework/engine-react-grid-layout,
 * @wirework/engine-gridstack): cells placed by x/y/w/h in column and row
 * units, a change reported as placements by cell id, and the pure
 * operations on such a template — everything but the library that draws
 * it. An engine adds its name, the fields only its renderer reads (a row
 * height, a margin) and the renderer.
 */
import { z } from "zod";
import { cellBaseSchema, type CellBase, type CellSize, type PageViewModel } from "@wirework/schema";

/** Column count when the template names none. */
export const DEFAULT_GRID_COLS = 12;
/** Height (grid rows) given to appended cells. */
export const DEFAULT_GRID_CELL_ROWS = 2;

/** A placement in column/row units. */
export const gridPlacementSchema = z.object({
  x: z.number().int().min(0),
  y: z.number().int().min(0),
  w: z.number().int().min(1),
  h: z.number().int().min(1),
});
export type GridPlacement = z.infer<typeof gridPlacementSchema>;

/** Placements keyed by cell id — a grid renderer's CHANGE payload. */
export const gridPlacementsSchema = z.record(z.string(), gridPlacementSchema);
export type GridPlacements = z.infer<typeof gridPlacementsSchema>;

/** A cell of a grid template: its identity and binding plus its placement. */
export const gridCellSchema = cellBaseSchema.extend(gridPlacementSchema.shape);
export type GridCell = z.infer<typeof gridCellSchema>;

/** What every grid template holds; an engine's template extends it. */
export interface GridTemplate extends PageViewModel {
  cells: GridCell[];
  /** Column count; `DEFAULT_GRID_COLS` when absent. */
  cols?: number | undefined;
}

/** The column count of a template, with the default applied. */
export const gridCols = (template: GridTemplate): number => template.cols ?? DEFAULT_GRID_COLS;

const overlap = (a: GridPlacement, b: GridPlacement): boolean =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * The cell where nothing placed is in its way: down until it is free, then up as far as it stays so. Below or up to a
 * cell in one step, never row by row: a page's file may say any number.
 */
function settled<C extends GridPlacement>(cell: C, placed: readonly GridPlacement[]): C {
  const below = ({ y, h }: GridPlacement): number => y + h;
  const free = (y: number): number => {
    const inTheWay = placed.find((other) => overlap({ ...cell, y }, other));
    return inTheWay === undefined ? y : free(below(inTheWay));
  };
  const y = free(cell.y);
  const above = placed.filter((other) => below(other) <= y && overlap({ ...cell, y: other.y }, other));
  return { ...cell, y: Math.max(0, ...above.map(below)) };
}

/**
 * The cells with every gap closed upwards, as the drawing libraries close them after a drop; where two want one
 * place, `first` has it and the other goes below. The order of the list stays: it is not a place.
 */
function closed<C extends GridCell>(cells: readonly C[], first?: string): C[] {
  const byPlace = [...cells].sort(
    (a, b) => a.y - b.y || Number(b.id === first) - Number(a.id === first) || a.x - b.x || a.id.localeCompare(b.id),
  );
  const placed = byPlace.reduce<C[]>((above, cell) => [...above, settled(cell, above)], []);
  return cells.map((cell) => placed.find((other) => other.id === cell.id) ?? cell);
}

const placementsOf = (cells: readonly GridCell[]): string =>
  JSON.stringify(cells.map(({ id, x, y, w, h }) => [id, x, y, w, h]).sort());

/**
 * The cell `like` has, put among `others` where `like` has it. When the others only moved up into the gap it left,
 * each goes back to its own place; when something else was changed since, they make room.
 */
function placedLike(others: readonly GridCell[], cell: GridCell, like: readonly GridCell[], cols: number): GridCell[] {
  const before = like.slice(0, like.indexOf(cell)).map(({ id }) => id);
  const index = others.reduce((after, { id }, at) => (before.includes(id) ? at + 1 : after), 0);
  const rest = like.filter((other) => other !== cell);
  if (placementsOf(closed(others)) === placementsOf(closed(rest))) {
    const back = others.map((other) => {
      const { x, y, w, h } = rest.find(({ id }) => id === other.id) ?? other;
      return { ...other, x, y, w, h };
    });
    return [...back.slice(0, index), cell, ...back.slice(index)];
  }
  const w = Math.min(cell.w, cols);
  const fitted = { ...cell, w, x: Math.min(cell.x, cols - w) };
  // The cell first, then the others around it: one that stands higher and reaches into its place goes below it.
  const around = [...others]
    .sort((a, b) => a.y - b.y || a.x - b.x)
    .reduce<GridCell[]>(
      (placed, other) => [...placed, placed.some((up) => overlap(up, other)) ? settled(other, placed) : other],
      [fitted],
    );
  const moved = others.map((other) => around.find(({ id }) => id === other.id) ?? other);
  return closed([...moved.slice(0, index), fitted, ...moved.slice(index)], cell.id);
}

export interface GridOperationsOptions<T extends GridTemplate> {
  /** A template with no cells — what a builder starts from. */
  empty: () => T;
  /** Height (grid rows) of an appended cell; `DEFAULT_GRID_CELL_ROWS` when absent. */
  cellRows?: number | undefined;
}

/**
 * The layout operations of a grid template, pure and library-free: an
 * appended cell is a full-width band below the lowest one (a "tall" one
 * twice as high — room for a layout inside), a cell another layout has
 * comes back to its place there (`placeCell`), a change moves the cells it
 * names (unknown ids are ignored), and a cell wider than the grid is a
 * problem the renderer would otherwise clamp silently.
 */
export function gridOperations<T extends GridTemplate>({
  empty,
  cellRows = DEFAULT_GRID_CELL_ROWS,
}: GridOperationsOptions<T>) {
  return {
    empty,
    cells: (template: T): CellBase[] => template.cells,
    appendCell: (template: T, cell: CellBase, size: CellSize = "default"): T => {
      const y = template.cells.reduce((bottom, placed) => Math.max(bottom, placed.y + placed.h), 0);
      const h = size === "tall" ? cellRows * 2 : cellRows;
      return { ...template, cells: [...template.cells, { ...cell, x: 0, y, w: gridCols(template), h }] };
    },
    removeCell: (template: T, cellId: string): T => ({
      ...template,
      cells: template.cells.filter((cell) => cell.id !== cellId),
    }),
    placeCell: (template: T, cellId: string, like: T): T => {
      const cell = like.cells.find((candidate) => candidate.id === cellId);
      if (cell === undefined) return template;
      const others = template.cells.filter((other) => other.id !== cellId);
      return { ...template, cells: placedLike(others, cell, like.cells, gridCols(template)) };
    },
    applyChange: (template: T, placements: GridPlacements): T => ({
      ...template,
      cells: template.cells.map((cell) => ({ ...cell, ...placements[cell.id] })),
    }),
    validate: (template: T): string[] => {
      const cols = gridCols(template);
      return template.cells.flatMap((cell, index) =>
        cell.x + cell.w > cols
          ? [`cells[${index}] (#${cell.id}) exceeds the grid: x ${cell.x} + w ${cell.w} > ${cols} columns`]
          : [],
      );
    },
  };
}

/** How an engine turns columns and rows into lengths, in px. */
export interface GridMeasures {
  rowHeight: number;
  /** Between two cells. */
  gap: number;
  /** Between the outermost cells and the layout's own edge. */
  edge: number;
}

/**
 * Where the drawing library will put the cells, as CSS lengths, and how high the whole will be: what a page shows of
 * its layout before the library is there. Gaps are closed upwards, as the library closes them.
 */
export function gridPlaces(template: GridTemplate, { rowHeight, gap, edge }: GridMeasures) {
  const cols = gridCols(template);
  const column = `(100% - ${2 * edge + (cols - 1) * gap}px) / ${cols}`;
  const across = (count: number, more: number) => `calc(${column} * ${count} + ${more}px)`;
  const placed = closed(template.cells);
  const cells = placed.map(({ id, x, y, w, h }) => ({
    id,
    left: across(x, edge + x * gap),
    top: `${edge + y * (rowHeight + gap)}px`,
    width: across(Math.min(w, cols), (Math.min(w, cols) - 1) * gap),
    height: `${h * rowHeight + (h - 1) * gap}px`,
  }));
  const rows = placed.reduce((bottom, { y, h }) => Math.max(bottom, y + h), 0);
  return { height: rows === 0 ? "0px" : `${2 * edge + rows * rowHeight + (rows - 1) * gap}px`, cells };
}
