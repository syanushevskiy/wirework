/**
 * What this application registers for its GRID table beside the filter of
 * the filters menu (failed-only-filter.tsx), each under a name a page lists:
 *
 *  - a TOOLBAR item, `top` — a button "Back to top": the list is asked for
 *    again from its first rows (the tables' `refresh`, which is all a tool
 *    may do beside clearing the filters);
 *  - a ROW ACTION, `mark` — a button "Mark": it tells the page which row
 *    (the tables' `row-action`), and the page's reaction decides what that
 *    means. It carries no state: nothing of the row says it is marked.
 *
 * No demo page lists them from the start: a page's `toolbar` and
 * `rowActions` settings name them (the scenarios set them), as a host's own
 * always are.
 */
import { CheckOutlined, VerticalAlignTopOutlined } from "@ant-design/icons";
import { Button } from "antd";
import { TextMenuFilter, type MenuFilterProps } from "@wirework/ag-grid";
import { RefreshItem, type TableRowActionProps, type TableToolbarItemProps } from "@wirework/antd-widgets";

export function TopItem({ loading, refresh }: TableToolbarItemProps) {
  return (
    <Button
      type="text"
      size="small"
      icon={<VerticalAlignTopOutlined />}
      disabled={loading}
      onClick={refresh}
      // The icon has a name of its own; the button's is its text alone.
      aria-label="Back to top"
    >
      Back to top
    </Button>
  );
}

/**
 * The application's OWN Reload, registered under the standard name `refresh`: a host's item under a standard name
 * REPLACES it. It is the standard one in a box that says whose it is — an application would put its own icon or
 * its own confirmation here.
 */
export function AppRefreshItem(props: TableToolbarItemProps) {
  return (
    <span data-host-tool="refresh">
      <RefreshItem {...props} />
    </span>
  );
}

/**
 * The application's OWN text filter of the filters menu, registered under the standard name `text`: it takes the
 * standard one's place on this table — here the standard one in a box that says whose it is.
 */
export function AppTextFilter(props: MenuFilterProps) {
  return (
    <span data-host-filter="text">
      <TextMenuFilter {...props} />
    </span>
  );
}

export function MarkAction({ act }: TableRowActionProps) {
  return <Button type="text" size="small" icon={<CheckOutlined />} onClick={() => act()} aria-label="Mark" />;
}
