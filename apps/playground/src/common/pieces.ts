/**
 * EVERYBODY's pieces (doc/ADR/0029-client-pages-in-pieces.md): what any
 * page of the application may use — imports and one list, no logic. A
 * page's own are in its folder's `pieces.ts`; the host collects both
 * (host/boot.ts).
 *
 * A piece is here, and not in a page's folder, when a second page names it
 * or the builder's scenarios do: the builder's page has no pieces of its
 * own and offers these.
 */
import { definePieces } from "@wirework/engine";
import archiveSetFavorite from "./actions/archive-set-favorite";
import logEvent from "./actions/log-event";
import navFollow from "./actions/nav-follow";
import navGo from "./actions/nav-go";
import resetCounter from "./actions/reset-counter";
import drop from "./appearances/drop";
import runsRetryable from "./predicates/runs-retryable";
import userHasRole from "./predicates/user-has-role";
import copy from "./table/cells/copy";
import runStatus from "./table/cells/run-status";
import text from "./table/menu-filters/text";
import refresh from "./table/toolbar-items/refresh";
import statusBadge from "./widgets/status-badge";

export default definePieces({
  common: true,
  // The application's own things. Sorted by folder; the order means nothing.
  pieces: [archiveSetFavorite, logEvent, navFollow, navGo, resetCounter, drop, runsRetryable, userHasRole, statusBadge],
  // What the application adds to a widget, under that widget.
  extends: {
    table: [copy, runStatus, text, refresh],
  },
});
