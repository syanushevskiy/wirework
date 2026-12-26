/**
 * The archive as a GRID (widgets.ag-grid.table, @wirework/ag-grid): AG Grid
 * renders the rows, the list is windowed as on the Infinite List page, and
 * a filters menu stands beside the column menu. The archive's server starts
 * over when the page opens.
 */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({
  initialState: () => demoPageData["ag-grid"],
  onOpen: (_store, { archive }) => archive.reset(),
});
