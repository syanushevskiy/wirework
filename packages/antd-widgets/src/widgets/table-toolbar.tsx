/**
 * The BAR above the two antd tables: the table's TITLE at its left, then —
 * at its right — the table's own FILTERS (`filters`: always in view, by a
 * property no column needs to show) and the TOOLBAR: the items the page
 * listed (`toolbar`), then the column menu's button. While rows are selected with their checkboxes the bar says how
 * many, after the title. And the three STANDARD items, which a host replaces by
 * registering its own under the same name (`createAntdTable({ toolbar })`).
 * Render-only: logic in useTableToolbar.
 */
import type { ReactNode } from "react";
import { ClearOutlined, ReloadOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { toolbarButtonSchema } from "@wirework/widget-contracts";
import { useActionButton } from "../hooks/use-action-button";
import type { ColumnMenuView } from "../hooks/use-column-state";
import type { RowSelectionView } from "../hooks/use-row-selection";
import type { TableToolbarItemProps, TableToolbarItems, ToolbarEntry } from "../hooks/use-table-toolbar";
import type { ToolbarFilterEntry } from "../hooks/use-toolbar-filters";
import { ActionButton } from "./action-button";
import { ColumnMenu } from "./column-menu";
import { FilterControl } from "./header-filter";

/** `reset-filters`: filter by nothing — disabled while nothing is filtered by. */
export function ResetFiltersItem({ filtered, resetFilters }: TableToolbarItemProps) {
  return (
    <Button
      type="text"
      size="small"
      icon={<ClearOutlined />}
      disabled={!filtered}
      onClick={resetFilters}
      // The icon has a name of its own ("clear"); the button's is its text alone.
      aria-label="Reset Filters"
      data-testid="table-reset-filters"
    >
      Reset Filters
    </Button>
  );
}

/** `refresh`: ask for the rows again — spinning, and not to be clicked, while they are on their way. */
export function RefreshItem({ loading, refresh }: TableToolbarItemProps) {
  return (
    <Button
      type="text"
      size="small"
      icon={<ReloadOutlined spin={loading} />}
      disabled={loading}
      onClick={refresh}
      aria-label="Reload"
      title="Reload"
      data-testid="table-refresh"
    />
  );
}

/**
 * `button`: a tool the page describes (`params: { id, label, icon?, danger?, confirm?, needsSelection? }`). A press tells
 * the page which button it was and what is selected: `toolbar-action` with `detail: { id }`. With `needsSelection`
 * it is a BULK action — not to be pressed while no row is selected, which its tip then says, and `{count}` in its
 * question is how many are.
 */
export function ButtonItem({ params, selection, act }: TableToolbarItemProps) {
  const button = useActionButton(toolbarButtonSchema, params);
  if (button === undefined) return null;
  const count = selection.keys.length;
  const waits = button.needsSelection && count === 0;
  return (
    <ActionButton
      {...button}
      compact={false}
      confirm={button.confirm?.replaceAll("{count}", String(count))}
      disabled={waits}
      reason={waits ? "Select rows first" : undefined}
      onAct={() => act({ id: button.id })}
    />
  );
}

/** The items every antd table has; a host's own are laid over them by name. */
export const STANDARD_TOOLBAR: TableToolbarItems = {
  "reset-filters": ResetFiltersItem,
  refresh: RefreshItem,
  button: ButtonItem,
};

/** The standard items with the host's over them — made once, where the table is made. */
export function toolbarItems(own: TableToolbarItems | undefined): TableToolbarItems {
  return own === undefined ? STANDARD_TOOLBAR : { ...STANDARD_TOOLBAR, ...own };
}

/**
 * What the bar says of the row selection: how many rows are selected — and how many of them the table does not
 * hold now (a windowed list moved on, a filter), so the number is never a puzzle — with the way to select none.
 * The words are a STATUS that is always there, empty while nothing is selected: a screen reader hears the first
 * row ticked, which a region that only then appears would not say.
 */
function SelectionNote({ selection }: { selection: RowSelectionView }) {
  const selected = selection.keys.length;
  const elsewhere = selected - selection.rows.length;
  return (
    <div className="ww-table__selection" data-testid="table-selection" data-count={selected}>
      <span role="status">
        {selected === 0 ? "" : `${selected} selected${elsewhere === 0 ? "" : ` (${elsewhere} not shown)`}`}
      </span>
      {selected === 0 ? null : (
        <Button type="link" size="small" onClick={selection.clear} data-testid="table-selection-clear">
          Clear
        </Button>
      )}
    </div>
  );
}

export interface TableToolbarProps {
  /** The table's title, at the bar's left; "" for none. */
  title: string;
  /** The table's own filters, before the tools. */
  filters: ToolbarFilterEntry[];
  items: ToolbarEntry[];
  columnMenu: ColumnMenuView | undefined;
  /** Where the filters and the tools stand (`toolbarAlign`): at the bar's right edge, or straight after the title. */
  align: "left" | "right";
  /** A tool of the table's own, between the items and the column menu's button — another menu (table-kit.ts). */
  extra?: ReactNode;
  /** The row selection, when rows are selected with checkboxes: the bar says how many are, with Clear. */
  selection?: RowSelectionView | undefined;
}

export function TableToolbar({ title, filters, items, columnMenu, align, extra, selection }: TableToolbarProps) {
  const tools = items.length > 0 || columnMenu !== undefined || (extra !== undefined && extra !== null);
  // A table that selects rows always has its bar: the first row ticked moves nothing.
  if (title === "" && filters.length === 0 && !tools && selection === undefined) return null;
  return (
    <div className="ww-table__bar" data-testid="table-bar" data-align={align}>
      {title === "" ? null : (
        <div className="ww-table__title" data-testid="table-title" role="heading" aria-level={3}>
          {title}
        </div>
      )}
      {selection === undefined ? null : <SelectionNote selection={selection} />}
      {filters.length === 0 ? null : (
        <div className="ww-table__filters" data-testid="table-filters" role="group" aria-label="Table filters">
          {filters.map(({ id, ...filter }) => (
            <span key={id} className="ww-table__bar-filter">
              <span className="ww-table__bar-label">{filter.title}</span>
              <FilterControl {...filter} property={id} testId="table-bar-filter" />
            </span>
          ))}
        </div>
      )}
      {tools ? (
        <div className="ww-table__toolbar" data-testid="table-toolbar" role="toolbar" aria-label="Table tools">
          {items.map(({ key, name, Item, props }) => (
            <span key={key} className="ww-table__tool" data-testid="table-toolbar-item" data-name={name}>
              <Item {...props} />
            </span>
          ))}
          {extra}
          {columnMenu ? <ColumnMenu menu={columnMenu} /> : null}
        </div>
      ) : null}
    </div>
  );
}
