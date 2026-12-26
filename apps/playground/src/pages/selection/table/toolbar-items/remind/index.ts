import { defineTableToolbarItem } from "@wirework/antd-widgets";
import { RemindItem } from "./remind-item";

export default defineTableToolbarItem({
  name: "selection-remind",
  description: "A menu “Remind…”: a reminder about the rows selected, sent by email or by SMS (detail.by)",
  component: RemindItem,
});
