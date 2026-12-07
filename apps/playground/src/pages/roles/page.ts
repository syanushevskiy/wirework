/** One card showing how roles work: an input for everyone, a button and its echo for the admin (doc/ADR/0012-roles.md). */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({ initialState: () => demoPageData.roles });
