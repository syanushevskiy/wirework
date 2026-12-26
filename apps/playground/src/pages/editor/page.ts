/** The one page with the LAZY widget (doc/ADR/0018-lazy-widgets.md): the code editor's code is asked for here only. */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({ initialState: () => demoPageData.editor });
