/**
 * Three thousand runs as a WINDOWED list (widgets.infinite-list.table): the
 * store holds a slice of two hundred, the DOM two dozen, and the
 * list-position widget under it says where the list stands and jumps along
 * it. The archive's server starts over when the page opens.
 */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({
  initialState: () => demoPageData["infinite-list"],
  onOpen: (_store, { archive }) => archive.reset(),
});
