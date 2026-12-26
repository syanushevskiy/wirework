import { defineTableCell } from "@wirework/antd-widgets";
import { RunStatusCell } from "./run-status-cell";

export default defineTableCell({
  name: "run-status",
  description: "A run's state as a tag, with the failure's message in a tooltip",
  component: RunStatusCell,
});
