import { defineTableCell } from "@wirework/antd-widgets";
import { CopyCell } from "./copy-cell";

export default defineTableCell({
  name: "copy",
  description: "The value with a Copy button that puts it on the clipboard",
  component: CopyCell,
});
