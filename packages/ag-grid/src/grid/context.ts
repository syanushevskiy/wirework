/**
 * What the grid's own components read. AG Grid renders a cell and a header
 * through components it is NAMED in the column definitions, and makes them
 * again whenever a definition changes — so what changes often (the cell
 * selection, the filter choice, the order) is not in the definitions: it
 * comes through React context, which reaches the grid's components like any
 * others, and the definitions stay as they are while a rectangle of cells is
 * dragged or a filter is typed.
 */
import { createContext } from "react";
import type { ColumnOrder } from "@wirework/widget-contracts";
import type {
  CellSelectionView,
  ColumnChoice,
  FilterChoice,
  RowActionEntriesView,
  TableCellRenderers,
} from "@wirework/antd-widgets/table-kit";

/** What a body cell needs beyond its column and its row. */
export interface BodyContextValue {
  /** The host's cell renderers, by name. */
  cells: TableCellRenderers;
  /** The cell selection's attributes of a cell (where it is, its part in the selection); undefined while cells are not selected. */
  attributes: CellSelectionView["cellAttributes"];
  /** The row actions, and the way to use one. */
  actions: RowActionEntriesView;
  /** The `loadingText` setting: what a row that is on its way says in its place; "" = nothing. */
  loadingText: string;
}

/** What a header needs beyond its column. */
export interface HeadContextValue {
  /** The `headerFilters` setting: the filters and the sorting are offered in the headers. */
  offered: boolean;
  choice: FilterChoice;
  order: ColumnOrder;
  choose: (property: string, next: ColumnChoice) => void;
  sort: (property: string) => void;
  /** Whether a period has somewhere to live (the `filterBetween` port is bound): a date column offers one only then. */
  keepsPeriods: boolean;
  /** The `filterRow` setting: a column's filter is a control under its title too, always in view. */
  filterRow: boolean;
}

// Never read without a provider: the table renders both around its grid.
export const BodyContext = createContext<BodyContextValue | undefined>(undefined);
export const HeadContext = createContext<HeadContextValue | undefined>(undefined);
