/**
 * A TOOLBAR item of this page's own, `top` — a button "Back to top": the
 * list is asked for again from its first rows (the tables' `refresh`, which
 * is all a tool may do beside clearing the filters). The page's `toolbar`
 * setting names it (the scenarios set it).
 */
import { VerticalAlignTopOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { TableToolbarItemProps } from "@wirework/antd-widgets";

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
