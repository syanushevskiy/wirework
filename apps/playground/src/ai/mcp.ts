/**
 * The application's MCP SERVER (doc/ADR/0030-mcp-server.md): the protocol of
 * `@wirework/mcp` over this application's own tools (tools.ts). The host is
 * booted as the browser boots it — registered, nothing rendered, no page
 * opened — so what the server answers is what the application has.
 *
 * It answers for the source AS THIS MODULE WAS LOADED. `scripts/serve.mjs`
 * asks Vite for the module at every message, and Vite loads it anew once a
 * file under it changed — a page's JSON, a piece, a contract — or a file
 * was added or removed, so the server an agent talks to follows the files
 * it writes: a moment after the write, when the file watcher has told of it.
 */
import { createMcpServer, type McpServer } from "@wirework/mcp";
import { boot } from "../host/boot";
import { applicationTools } from "./tools";

const INSTRUCTIONS =
  "This server answers questions about one Wirework application, whose pages are JSON. Read `guide` once. Find every name with `catalog_find` and `catalog_get` instead of guessing it. Start a change from `page_get`, and check every page file with `page_check` before writing it. Every tool only reads, and the answers follow the source: a file you wrote is what an answer is made from a moment later.";

let made: McpServer | undefined;

/** The server over the application as this module was loaded: booted once, however many messages it answers. */
export function applicationServer(): McpServer {
  made ??= createMcpServer({
    name: "wirework",
    version: "0.1.0",
    instructions: INSTRUCTIONS,
    // Nothing navigates while nothing is shown.
    ...applicationTools(boot({ navigator: { go: () => undefined } })),
  });
  return made;
}
