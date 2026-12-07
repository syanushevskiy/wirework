/** A replacement of a STANDARD item is a common piece: it says which name it takes, and for which tables. */
import { GRID_TABLE_KIND } from "@wirework/ag-grid";
import { defineTableToolbarItem } from "@wirework/antd-widgets";
import { AppRefreshItem } from "./refresh-item";

export default defineTableToolbarItem({
  name: "common-refresh",
  replaces: "refresh",
  widgets: [GRID_TABLE_KIND],
  description: "The application's own Reload, in the standard one's place on the grid table",
  component: AppRefreshItem,
});
