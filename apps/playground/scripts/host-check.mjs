/**
 * THE MCP SERVER'S ANSWERS FOLLOW THE SOURCE — held to its word, end to end
 * (doc/ADR/0030-mcp-server.md): the very function that serves the
 * application (`serveFollowing`, serve.mjs — Vite's watcher in host.mjs,
 * `freshServer` and `serveLines` of `@wirework/mcp`) serves a small
 * application of this check's own making, and is asked over its streams
 * as a client asks: the answer must follow a file CHANGED, a file ADDED to a
 * glob and one REMOVED from it, and a file left broken must be an answer
 * that names it — until it is mended.
 *
 * The small application lives in `.claude-tmp/host-check/` (ignored by git
 * and by the linter, removed when the check ends) — never in the real
 * application's source: a dev server that is running, an agent's own MCP
 * server and a suite in another terminal all watch those files.
 *
 *   pnpm ai:check   (the second part of it)
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline";
import { PassThrough } from "node:stream";
import { fileURLToPath } from "node:url";
import { serveFollowing } from "./serve.mjs";

/** How long one answer may take: the first one waits for Vite to start. */
const ANSWER_WITHIN_MS = 60_000;
/** How long a change on the disk may take to show: the file watcher tells of it a moment after the write. */
const CHANGE_WITHIN_MS = 20_000;

const ROOT = fileURLToPath(new URL("../../../.claude-tmp/host-check/", import.meta.url));
/** The protocol's package, by its file: the small application is outside every workspace package. */
const MCP = `/@fs${fileURLToPath(new URL("../../../packages/mcp/src/index.ts", import.meta.url))}`;
const page = (name) => `${ROOT}pages/${name}.json`;
const titled = (title) => `${JSON.stringify({ title })}\n`;
const remove = () => rmSync(ROOT, { recursive: true, force: true });

/** What carries the messages: nothing of the application, as the real one (src/ai/serve.ts). */
const CARRIER = `export { freshServer, serveLines } from ${JSON.stringify(MCP)};
`;

/** The application in small — what the real one's pages module is: a glob over JSON files, and a tool that reads it. */
const APPLICATION = `import { createMcpServer } from ${JSON.stringify(MCP)};
const pages = import.meta.glob("./pages/*.json", { eager: true });
const titles = Object.values(pages).map((page) => page.default.title).sort().join(", ");
let made;
export const applicationServer = () =>
  (made ??= createMcpServer({
    name: "host-check",
    version: "0",
    tools: [
      { name: "titles", description: "The pages' titles", input: { properties: {} }, readOnly: true, handler: () => titles },
    ],
  }));
`;

function expect(what, held) {
  if (!held) throw new Error(`Host check failed: ${what}`);
  console.log(`  ok  ${what}`);
}

remove();
mkdirSync(`${ROOT}pages`, { recursive: true });
writeFileSync(`${ROOT}carrier.js`, CARRIER);
writeFileSync(`${ROOT}application.js`, APPLICATION);
writeFileSync(page("one"), titled("One"));
process.on("exit", remove);
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(signal, () => process.exit(1));

const input = new PassThrough();
const output = new PassThrough();
const answers = createInterface({ input: output })[Symbol.asyncIterator]();
let asked = 0;

/** The tool called as a client calls it: its text, or the error the server answered with. */
async function titles() {
  asked += 1;
  input.write(`${JSON.stringify({ jsonrpc: "2.0", id: asked, method: "tools/call", params: { name: "titles" } })}\n`);
  let timer;
  const late = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`no answer within ${ANSWER_WITHIN_MS} ms`)), ANSWER_WITHIN_MS);
  });
  try {
    const { value } = await Promise.race([answers.next(), late]);
    const answer = JSON.parse(value);
    if (answer.id !== asked) throw new Error(`the answer is for request ${answer.id}, not ${asked}`);
    return answer.error === undefined
      ? answer.result.content[0].text
      : `ERROR ${answer.error.code} ${answer.error.message}`;
  } finally {
    clearTimeout(timer);
  }
}

/** Ask until the answer is the one waited for — or say that it never came. */
async function eventually(what, held) {
  const until = Date.now() + CHANGE_WITHIN_MS;
  let answer = await titles();
  while (!held(answer) && Date.now() < until) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    answer = await titles();
  }
  expect(`${what} — "${answer.slice(0, 110)}"`, held(answer));
}

const serving = serveFollowing({ input, output, root: ROOT, carrier: "/carrier.js", application: "/application.js" });
// A failure to start is reported where the first answer is awaited, not as an unhandled rejection.
serving.catch(() => undefined);

try {
  const first = await Promise.race([titles(), serving.then(() => "the server ended before it answered")]);
  expect(`the server answers from the files — "${first}"`, first === "One");
  writeFileSync(page("one"), titled("Changed"));
  await eventually("a file changed is what the next answer is made from", (answer) => answer === "Changed");
  writeFileSync(page("one"), "{");
  await eventually(
    "a file left broken is an answer that says why, and names the file",
    (answer) =>
      answer.startsWith("ERROR -32603 The application cannot be read as it is now") && answer.includes("one.json"),
  );
  writeFileSync(page("one"), titled("Mended"));
  await eventually("and once it is mended the server answers again", (answer) => answer === "Mended");
  writeFileSync(page("two"), titled("Two"));
  await eventually("a file added to a glob is found", (answer) => answer === "Mended, Two");
  rmSync(page("two"));
  await eventually("and one removed is gone from it", (answer) => answer === "Mended");
  input.end();
  await serving;
  expect("the server ends when its input does", true);
  console.log("The MCP server's answers follow the source.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  input.end();
  remove();
}
