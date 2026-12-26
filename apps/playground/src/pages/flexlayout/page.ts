/** Two cards as FlexLayout tabsets, a layout engine of its own inside each: a grid, flex rows (doc/ADR/0010-flex-rows.md). */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({ initialState: () => demoPageData.flexlayout });
