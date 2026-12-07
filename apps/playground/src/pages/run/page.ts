/**
 * The run is loaded by the PAGE's `load` reaction (viewModel.json); which
 * run: the router's parameter, at route.params.runId.
 */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({ initialState: () => demoPageData.run });
