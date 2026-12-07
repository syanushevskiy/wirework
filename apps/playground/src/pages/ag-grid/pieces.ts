/**
 * The pieces of the page "ag-grid" — the only place they are named: imports
 * and one list. What the page adds to the TABLE is under `extends.table`,
 * as it is filed under `table/`.
 */
import { definePieces } from "@wirework/engine";
import failedOnly from "./table/menu-filters/failed-only";
import mark from "./table/row-actions/mark";
import top from "./table/toolbar-items/top";

export default definePieces({
  page: "ag-grid",
  extends: {
    table: [failedOnly, mark, top],
  },
});
