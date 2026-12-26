/**
 * The application's SERVICES — what an action may be given
 * (doc/ADR/0029-client-pages-in-pieces.md, "The common registration"): the
 * servers it talks to, the session, the router. One line a service, each
 * reviewed: an action names the ones it `uses` and receives exactly those,
 * so what a piece of a page can reach is read here and in its own file.
 *
 * `defineAction` and `definePage` are typed for these services; a page's
 * folder imports them from `@app/services` and nothing else of the host.
 *
 * The demo's servers are fakes with real latency (api/); a real application
 * builds its clients here instead.
 */
import { actionsOf } from "@wirework/engine";
import type { Store } from "@wirework/schema";
import { sampleRuns } from "@wirework/view-data-models-examples";
import type { ChoiceOption } from "@wirework/widget-contracts";
import type { InstructionFile } from "./ai/files";
import { createRunsServer, type RunsServer } from "./api/runs-server";
import { createSessionApi, type SessionApi } from "./api/session-api";
import { suiteOptionsFor } from "./api/suites-catalog";
import { ARCHIVE_TOTAL } from "./api/transport";

// A lazy widget's code goes through the demo's request tracking, so a scenario can hold it back like an answer.
export { loadedCode } from "./api/requests";

declare global {
  interface Window {
    /** A test's word on how long the fake servers' lists are (before the application starts): both hold that many runs. */
    wireworkListSize?: number;
  }
}

/** The host's router, as much of it as an action needs. */
export interface Navigator {
  /** Go to a path of the application, e.g. "/demo/pagination". */
  go(to: string): void;
}

export interface Services {
  /** The runs: twenty-three of them, the unfinished ones moving a step with every answer of the list. */
  runs: RunsServer;
  /** The archive: the same kind of list, long — three thousand runs nobody holds whole. */
  archive: RunsServer;
  /** Who is signed in, and with which roles. */
  session: SessionApi;
  /** The router: pages name where to go, the host decides how. */
  navigator: Navigator;
  /** The suites on offer for the applications chosen. */
  suitesFor: (applications: readonly string[]) => ChoiceOption[];
  /**
   * What the application says of itself to an AI agent (doc/ADR/0032-ai-instructions.md), as files by name:
   * `instructions.md` — the guide, the recipes and the catalog as one text — and `catalog.json`, the catalog as
   * data. Made from the registries when asked.
   */
  describe: () => Readonly<Record<InstructionFile, string>>;
}

/** The names of those files — the ONE list of them (`ai/files.ts`), for a page's folder that hands them out. */
export { INSTRUCTION_FILES, type InstructionFile } from "./ai/files";

/** How many runs a fake server holds: its own count, unless a test asked for long lists (`window.wireworkListSize`). */
const listSize = (own: number): number => {
  // No window: a script booted the host to ask what it registers (scripts/host.mjs) — there is no test to ask.
  const asked = typeof window === "undefined" ? undefined : window.wireworkListSize;
  return typeof asked === "number" && Number.isInteger(asked) && asked > 0 ? asked : own;
};

/** What only the HOST can give a service: its router, and what it has registered (known once the boot is over). */
export interface HostServices {
  navigator: Navigator;
  describe: Services["describe"];
}

export const createServices = ({ navigator, describe }: HostServices): Services => ({
  runs: createRunsServer({ seed: sampleRuns, total: listSize(23), latencyMs: 600 }),
  archive: createRunsServer({ seed: sampleRuns, total: listSize(ARCHIVE_TOTAL), latencyMs: 300, details: true }),
  session: createSessionApi({ latencyMs: 300 }),
  navigator,
  suitesFor: suiteOptionsFor,
  describe,
});

/** `defineAction` for this application: `uses` names services above, the handler is given exactly those. */
export const defineAction = actionsOf<Services>();

/** A page's own code (`pages/<page>/page.ts`): what a visit starts with, and what only this application knows about its opening. */
export interface PageCode {
  /** The data a visit's own store starts with. The host adds what the router matched, at `route`. */
  initialState: () => Record<string, unknown>;
  /**
   * Run once per visit, BEFORE the page's `load` event and its widgets'. What a page LOADS is configuration — its
   * `load` reaction, or a table's own — never this.
   */
  onOpen?: (store: Store, services: Services) => void;
}

export const definePage = (page: PageCode): PageCode => page;
