/**
 * The application's MCP SERVER as a process (doc/ADR/0030-mcp-server.md): an
 * AI client starts it in the repository and talks to it over standard input
 * and output — no port is opened, no secret is held. `.mcp.json` at the
 * repository's root names this command:
 *
 *   node apps/playground/scripts/mcp.mjs
 *
 * (Never through `pnpm`: it writes lines of its own to the standard output,
 * which carries the protocol's messages and nothing else. Whatever else
 * there is to say goes to the standard error.)
 *
 * THE ANSWERS FOLLOW THE SOURCE (serve.mjs): an agent that wrote a page file
 * is answered from that file, a moment after the write. A source that
 * cannot be loaded (a JSON file left broken) is an answer that says why and
 * names the file; the next message asks again.
 */
import { serveFollowing } from "./serve.mjs";

await serveFollowing({
  input: process.stdin,
  output: process.stdout,
  ready: () => console.error("wirework mcp: serving on stdio"),
});
