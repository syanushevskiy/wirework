/**
 * The application's own code, loaded in Node — for the scripts that ask it a
 * question without a browser: `ai-instructions.mjs`, `mcp.mjs`.
 *
 * The host's modules are TypeScript that Vite builds: they import pages by a
 * glob, styles, and each other by aliases. So Vite loads them here too, the
 * way it serves them to a browser (`ssrLoadModule`) — no second build, no
 * second list of what the application registers. NOTHING LISTENS ON A PORT —
 * no HTTP server (middleware mode) and no WebSocket server (`ws: false`:
 * without it Vite opens one for a browser's hot updates even here) — and
 * nothing is rendered.
 */
import { relative } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const playground = fileURLToPath(new URL("..", import.meta.url));

/**
 * Run `task` with a way to load a module of the application by its path under
 * the playground ("/src/ai/build.ts"), then let Vite go.
 *
 * With `watch`, Vite watches the files it loaded for as long as the task
 * runs: a module asked for again after one of its files changed — or after a
 * file was added or removed — is loaded anew, and one that cannot be loaded
 * is thrown until it is mended. For a task that outlives an edit (the MCP
 * server). Without it a module is loaded once, as a script that asks one
 * question wants.
 *
 * `root` is the folder the paths are under — the playground unless given:
 * `host-check.mjs` gives a folder of its own making, to hold this promise to
 * its word without touching the application's source.
 */
export async function withHost(task, { watch = false, root = playground } = {}) {
  const server = await createServer({
    root,
    appType: "custom",
    // A module that cannot be loaded is THROWN to the task, which says it its own way: Vite prints nothing itself.
    logLevel: "silent",
    server: { middlewareMode: true, hmr: false, ws: false, watch: watch ? {} : null },
    // Nothing is served to a browser: no dependency needs pre-bundling.
    optimizeDeps: { noDiscovery: true, include: [] },
    // Node loads a dependency itself unless told otherwise — and cannot load one whose modules import each other
    // without a file extension, as a bundler can. Those go through Vite.
    ssr: { noExternal: ["gridstack"] },
  });
  if (watch) {
    // A file CHANGED is Vite's to notice: it forgets the module and whatever imports it. A file ADDED or REMOVED
    // changes what a glob finds (a new page's folder), and telling the globs' modules of it is part of the hot
    // updates turned off above — so everything loaded is forgotten instead, and loaded anew when next asked for.
    const forgetAll = () => {
      for (const environment of Object.values(server.environments)) environment.moduleGraph.invalidateAll();
    };
    server.watcher.on("add", forgetAll);
    server.watcher.on("unlink", forgetAll);
  }
  try {
    return await task(async (path) => {
      try {
        return await server.ssrLoadModule(path);
      } catch (error) {
        throw withItsFile(error);
      }
    });
  } finally {
    await server.close();
  }
}

/**
 * Vite's error says WHAT is wrong ("Failed to parse JSON file."), and which file beside it (`loc`, `id`): one
 * message with both, since a message is all that travels on. Vite keeps the error and throws it again until the
 * file changes, so the file is added once.
 */
function withItsFile(error) {
  const file = error?.loc?.file ?? error?.id;
  if (!(error instanceof Error) || typeof file !== "string") return error;
  const where = `${relative(process.cwd(), file)}${error.loc?.line === undefined ? "" : `:${error.loc.line}`}`;
  if (!error.message.includes(where)) error.message = `${error.message} (${where})`;
  return error;
}
