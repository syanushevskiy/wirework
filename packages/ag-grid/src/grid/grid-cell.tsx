/**
 * The grid's BODY cells, as AG Grid's cell renderers: a data cell — the
 * column's `cell` as the antd tables show it (the kit's TableCell), in a box
 * that fills the grid's cell and says what the tables' cells say (`data-property`,
 * `data-cell`, where it is, its part in the selection, its tip) — and the
 * cell of the row actions. A BLANK row (a place of a windowed list the store
 * does not hold) is one full-width row saying that its row is on its way.
 * Render-only: what changes comes by context.
 */
import { useContext } from "react";
import type { IsFullWidthRowParams } from "ag-grid-community";
import type { CustomCellRendererProps } from "ag-grid-react";
import { getPath } from "@wirework/schema";
import { cellText, type TableColumn } from "@wirework/widget-contracts";
import { RowActionsCell, TableCell } from "@wirework/antd-widgets/table-kit";
import { BodyContext } from "./context";
import type { GridRow } from "./rows";

/** What a data column's definition passes its cells: the column, and its place among the columns shown. */
export interface GridCellParams {
  tableColumn: TableColumn;
  at: number;
}

export function GridCell({ data, tableColumn: column, at }: CustomCellRendererProps<GridRow> & GridCellParams) {
  const body = useContext(BodyContext);
  const rendered = data?.rendered;
  // A blank row has no cells: it is a full-width row (GridLoadingRow).
  if (body === undefined || rendered === undefined) return null;
  const value = getPath(rendered.row, column.property);
  return (
    <div
      className="ww-ag-grid__cell"
      // A cell is one line, cut where it does not fit: what its tip then says.
      data-tip={cellText(value) || undefined}
      data-property={column.property}
      data-cell={column.cell?.kind ?? "text"}
      // A row selected with its checkbox is tinted: the grid's row is several elements, so every cell says it.
      data-row-selected={body.actions.selection?.isSelected(rendered.key)}
      {...body.attributes?.(at, rendered)}
    >
      <TableCell column={column} row={rendered.row} value={value} cells={body.cells} />
    </div>
  );
}

/**
 * A BLANK row whole, as the grid's full-width row: the place of a row that is on its way says so (`loadingText`) in
 * one line across the grid — in view however far the columns are scrolled sideways.
 */
export function GridLoadingRow() {
  const body = useContext(BodyContext);
  return (
    // Hidden from a screen reader, as the antd list's are: two dozen rows reading the same words are noise.
    <div className="ww-ag-grid__loading-row" data-testid="table-loading-row" aria-hidden>
      {body?.loadingText}
    </div>
  );
}

/** Which rows are full-width ones: the blank — a stable function, the grid asks it for every row. */
export const isLoadingRow = ({ rowNode }: IsFullWidthRowParams<GridRow>): boolean =>
  rowNode.data?.rendered === undefined;

export function GridActionsCell({ data }: CustomCellRendererProps<GridRow>) {
  const body = useContext(BodyContext);
  const rendered = data?.rendered;
  if (body === undefined || rendered === undefined) return null;
  return (
    <div className="ww-ag-grid__cell ww-ag-grid__cell--actions" data-cell="actions">
      <RowActionsCell
        entries={body.actions.entries}
        rendered={rendered}
        act={body.actions.act}
        selection={body.actions.selection}
      />
    </div>
  );
}
