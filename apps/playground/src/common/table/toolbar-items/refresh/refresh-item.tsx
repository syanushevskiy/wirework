/**
 * The application's OWN Reload, in the standard `refresh`'s place on the
 * grid table. It is the standard one in a box that says whose it is — an
 * application would put its own icon or its own confirmation here.
 */
import { RefreshItem, type TableToolbarItemProps } from "@wirework/antd-widgets";

export function AppRefreshItem(props: TableToolbarItemProps) {
  return (
    <span data-host-tool="refresh">
      <RefreshItem {...props} />
    </span>
  );
}
