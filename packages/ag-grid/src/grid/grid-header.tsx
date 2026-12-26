/**
 * The grid's column HEADER, as AG Grid's header component: the title — a
 * click on a `sortable` column sorts, ascending, descending, not at all —,
 * the mark of the order, and the trigger of the column's filter: a filter
 * icon opening a list of values, a search icon a search box, a calendar a
 * period (the table kit's three boxes, each over the choice the table is
 * filtered by). And the header over the row actions. Render-only: logic in
 * useGridHeader / useHeaderDropdown.
 */
import { useContext } from "react";
import { CalendarOutlined, CaretDownOutlined, CaretUpOutlined, FilterFilled, SearchOutlined } from "@ant-design/icons";
import { Popover } from "antd";
import type { CustomHeaderProps } from "ag-grid-react";
import type { ColumnFilter, ColumnPin, TableColumn } from "@wirework/widget-contracts";
import {
  FilterControl,
  HeaderPeriod,
  HeaderSearch,
  HeaderValues,
  RowActionsTitle,
  type ColumnChoice,
  type FilterChoice,
} from "@wirework/antd-widgets/table-kit";
import { BodyContext } from "./context";
import { useGridHeader, useHeaderName } from "./use-grid-header";
import { useHeaderDropdown } from "./use-header-dropdown";

/** What a data column's definition passes its header: the column, and the edge it is pinned to. */
export interface GridHeaderParams {
  tableColumn: TableColumn;
  pinned: ColumnPin | undefined;
}

/** The icon of a filter's trigger, by what the column is filtered by: what tells a search from a period from a list. */
function TriggerIcon({ kind }: { kind: ColumnFilter["kind"] }) {
  if (kind === "text") return <SearchOutlined />;
  if (kind === "dates") return <CalendarOutlined />;
  return <FilterFilled />;
}

interface HeaderFilterProps {
  title: string;
  property: string;
  filter: ColumnFilter;
  choice: FilterChoice;
  choose: (property: string, next: ColumnChoice) => void;
}

function HeaderFilter({ title, property, filter, choice, choose }: HeaderFilterProps) {
  const view = useHeaderDropdown(filter, property, choice, choose);
  return (
    <span className="ww-ag-grid__filter" data-header-filter="true">
      <Popover
        trigger="click"
        placement="bottomRight"
        arrow={false}
        open={view.open}
        onOpenChange={view.setOpen}
        content={
          <div className="ww-grid-filter-dropdown" data-testid="grid-filter-dropdown">
            {filter.kind === "values" ? (
              <HeaderValues {...view.dropdown} title={title} options={filter.options} />
            ) : filter.kind === "text" ? (
              <HeaderSearch {...view.dropdown} title={title} />
            ) : (
              <HeaderPeriod {...view.dropdown} title={title} time={filter.time !== false} />
            )}
          </div>
        }
      >
        <button
          type="button"
          className="ww-grid-filter-trigger"
          data-testid="grid-filter-trigger"
          data-active={view.active}
          aria-label={`Filter ${title}`}
          aria-expanded={view.open}
        >
          <TriggerIcon kind={filter.kind} />
        </button>
      </Popover>
    </span>
  );
}

export function GridHeader({ tableColumn: column, pinned, eGridHeader }: CustomHeaderProps & GridHeaderParams) {
  const view = useGridHeader(column, pinned, eGridHeader);
  return (
    <div className="ww-ag-grid__head">
      <div
        className="ww-ag-grid__head-line"
        data-sortable={view.sortable}
        data-order={view.direction ?? "none"}
        {...(view.sortable ? { onClick: view.sort } : {})}
      >
        {/* With `oneLineHeaders` a title is one line, cut where it does not fit: what its tip then says. */}
        <span className="ww-ag-grid__title" data-testid="table-column-title" data-head-tip={column.title}>
          {column.title}
        </span>
        {view.sortable ? (
          <span className="ww-ag-grid__sort" aria-hidden="true">
            <CaretUpOutlined data-on={view.direction === "ASC"} />
            <CaretDownOutlined data-on={view.direction === "DESC"} />
          </span>
        ) : null}
        {view.filter === undefined ? null : (
          <HeaderFilter
            title={column.title}
            property={column.property}
            filter={view.filter}
            choice={view.choice}
            choose={view.choose}
          />
        )}
      </div>
      {/* The FILTER ROW: the column's filter as a control under its title, always in view. */}
      {view.rowFilter === undefined ? null : (
        <div className="ww-ag-grid__head-filter" data-header-filter="true">
          <FilterControl
            title={column.title}
            property={column.property}
            filter={view.rowFilter}
            {...view.row}
            testId="table-filter"
          />
        </div>
      )}
    </div>
  );
}

/** The header over the row actions: a name for a screen reader — and the checkbox for every row held, when rows are selected. */
export function GridActionsHeader({ eGridHeader }: CustomHeaderProps) {
  useHeaderName(eGridHeader, "Row actions");
  return <RowActionsTitle selection={useContext(BodyContext)?.actions.selection} />;
}
