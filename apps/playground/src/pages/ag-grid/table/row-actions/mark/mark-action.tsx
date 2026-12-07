/**
 * A ROW ACTION of this page's own, `mark` — a button "Mark": it tells the
 * page which row (the tables' `row-action`), and the page's reaction
 * decides what that means. It carries no state: nothing of the row says it
 * is marked. The page's `rowActions` setting names it (the scenarios set it).
 */
import { CheckOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { TableRowActionProps } from "@wirework/antd-widgets";

export function MarkAction({ act }: TableRowActionProps) {
  return <Button type="text" size="small" icon={<CheckOutlined />} onClick={() => act()} aria-label="Mark" />;
}
