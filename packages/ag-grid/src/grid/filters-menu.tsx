/**
 * The FILTERS MENU of the grid table (`filtersMenu` in the `grid-table`
 * contract): the "Filters" button in the toolbar above the table, before
 * "Columns", opening the filters the page listed — each under its label —
 * over Reset, which filters by nothing for all of them. The button says how
 * many of them are filtering. Render-only: logic in useFiltersMenu.
 */
import { FilterOutlined } from "@ant-design/icons";
import { Badge, Button, Flex, Popover } from "antd";
import type { FiltersMenuView } from "./use-filters-menu";

export function FiltersMenu({ menu }: { menu: FiltersMenuView }) {
  return (
    <Popover
      trigger="click"
      placement="bottomRight"
      title={
        <Flex justify="space-between" align="center" gap="large">
          <span>Filters</span>
          <Button
            type="link"
            size="small"
            disabled={menu.count === 0}
            onClick={menu.reset}
            data-testid="table-filters-reset"
          >
            Reset
          </Button>
        </Flex>
      }
      content={
        <div className="ww-table__filters-menu" data-testid="table-filters-menu">
          {menu.entries.map(({ key, name, label, active, Filter, props }) => (
            <div
              key={key}
              className="ww-table__menu-filter"
              data-testid="table-menu-filter"
              data-name={name}
              data-label={label}
              data-active={active}
            >
              {label === undefined ? null : <span className="ww-table__menu-filter-label">{label}</span>}
              <Filter {...props} />
            </div>
          ))}
        </div>
      }
    >
      <Button
        type="text"
        size="small"
        icon={<FilterOutlined />}
        // The icon has a name of its own ("filter"); the button's is its text alone.
        aria-label="Filters"
        data-testid="table-filters-button"
        data-count={menu.count}
      >
        Filters
        <Badge count={menu.count} size="small" color="blue" />
      </Button>
    </Popover>
  );
}
