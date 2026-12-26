import { defineTableRowAction } from "@wirework/antd-widgets";
import { MarkAction } from "./mark-action";

export default defineTableRowAction({
  name: "mark",
  description: "A button “Mark” on a row: it tells the page which row, and the page's reaction decides what that means",
  component: MarkAction,
});
