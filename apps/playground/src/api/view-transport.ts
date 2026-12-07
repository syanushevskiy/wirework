/**
 * The demo's view table API, as the fake servers answer it: which endpoint
 * serves which URL. Tables the SERVER describes (@wirework/table-view) ask
 * through this — one generic action, the URL comes from the page. A real
 * host passes `fetchTransport` instead.
 *
 * Every request carries the SESSION, and the admin's view refuses a session
 * without the admin role (doc/ADR/0012-roles.md): the page asks, the server
 * decides.
 */
import type { TableViewTransport } from "@wirework/table-view";
import type { RunsServer } from "./runs-server";
import type { SessionApi } from "./session-api";
import { createSessionsEndpoint } from "./sessions-server";
import {
  ARCHIVE_VIEW_URL,
  RUNS_ALL_VIEW_URL,
  RUNS_VIEW_URL,
  SESSIONS_VIEW_URL,
  createFakeTransport,
  forbidden,
} from "./transport";

export const createViewTransport = ({
  runs,
  archive,
  session,
}: {
  runs: RunsServer;
  archive: RunsServer;
  session: SessionApi;
}): TableViewTransport =>
  createFakeTransport(
    {
      [RUNS_VIEW_URL]: (request) => runs.fetchView(request),
      [ARCHIVE_VIEW_URL]: (request) => archive.fetchView(request),
      [RUNS_ALL_VIEW_URL]: (request, caller) =>
        caller.roles.includes("admin") ? runs.fetchViewAll(request) : forbidden(RUNS_ALL_VIEW_URL),
      [SESSIONS_VIEW_URL]: createSessionsEndpoint({ latencyMs: 300 }),
    },
    () => ({ roles: session.current().roles }),
  );
