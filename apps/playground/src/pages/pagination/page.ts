/**
 * The list is loaded by the TABLE's `load` reaction — the URL is
 * configuration, not code. Here is only what this application knows: the
 * server starts over with every visit of the list, so a visit always
 * replays the same sequence, and the user's SETTINGS (global state) decide
 * the page size and how the refresher starts.
 */
import { z } from "zod";
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

/** The user's page-size setting is a select's value: text. */
const pageSizeSetting = z.coerce.number().int().min(1);

export default definePage({
  initialState: () => demoPageData.pagination,
  onOpen: (store, { runs }) => {
    runs.reset();
    const pageSize = store.getAs("app.settings.pageSize", pageSizeSetting);
    if (pageSize !== undefined) store.set("pagination.pageSize", pageSize);
    if (store.get("app.settings.autoRefresh") === true) {
      store.set("pagination.autoRefresh", { enabled: true, interval: 5 });
    }
  },
});
