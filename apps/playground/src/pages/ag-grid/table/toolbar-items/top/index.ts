import { defineTableToolbarItem } from "@wirework/antd-widgets";
import { TopItem } from "./top-item";

export default defineTableToolbarItem({
  name: "top",
  description: "A button “Back to top”: the list is asked for again from its first rows",
  component: TopItem,
});
