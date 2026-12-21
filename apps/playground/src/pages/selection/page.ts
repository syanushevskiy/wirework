/**
 * Rows selected with checkboxes, and what is done with them
 * (doc/ADR/0031-row-selection-and-bulk-actions.md): a table of invoices
 * whose bar acts on the rows selected and whose rows carry icons of their
 * own — every one described in the page's JSON, one tool the page's own.
 */
import { demoPageData } from "@wirework/view-data-models-examples";
import { definePage } from "@app/services";

export default definePage({ initialState: () => demoPageData.selection });
