/**
 * An MCP server whose answers FOLLOW THE SOURCE (doc/ADR/0030-mcp-server.md),
 * served over a pair of streams: the one way `mcp.mjs` serves the
 * application, and the way `host-check.mjs` holds that promise to its word
 * on a folder of its own — the same lines, so what is checked is what runs.
 *
 * Vite watches the files it loaded (`withHost`'s `watch`). Two modules are
 * asked of it:
 *  - the CARRIER, once: `freshServer` and `serveLines` of `@wirework/mcp`,
 *    and nothing of the application — so a source left broken cannot take
 *    the process down;
 *  - the APPLICATION's server, at EVERY message: Vite gives the module it
 *    has while nothing changed, and loads it anew once a file under it
 *    changed or a file was added or removed. One that cannot be loaded is an
 *    answer that says why; the next message asks again.
 */
import { withHost } from "./host.mjs";

export async function serveFollowing({
  input,
  output,
  root,
  carrier = "/src/ai/serve.ts",
  application = "/src/ai/mcp.ts",
  ready = () => undefined,
}) {
  await withHost(
    async (load) => {
      const { freshServer, serveLines } = await load(carrier);
      const current = async () => (await load(application)).applicationServer();
      ready();
      await serveLines(freshServer(current), input, output);
    },
    { watch: true, ...(root === undefined ? {} : { root }) },
  );
}
