/**
 * The MCP server, checked as a CLIENT meets it (doc/ADR/0030-mcp-server.md,
 * "How it is tested"): the process is started, greeted, and every tool is
 * called over its standard input and output — with a page of the
 * application, a draft that works and three that do not. It fails on the
 * first answer that is not what the application should say, on an answer
 * that does not come, and on a server that does not end or ends badly.
 *
 * IT ONLY READS. That the server's answers follow the files as they change
 * is proven beside it, on a folder of that check's own (host-check.mjs),
 * and by `freshServer`'s unit tests — never by writing to the
 * application's source here.
 *
 *   pnpm ai:check   (the last part of it)
 */
import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

/** How long one answer may take: the first one waits for the application to be loaded. */
const ANSWER_WITHIN_MS = 60_000;
/** How long the server may take to end once its input has. */
const END_WITHIN_MS = 15_000;

const server = spawn(process.execPath, [fileURLToPath(new URL("./mcp.mjs", import.meta.url))], {
  stdio: ["pipe", "pipe", "inherit"],
});
const ended = new Promise((resolve) => server.on("exit", resolve));
const answers = createInterface({ input: server.stdout })[Symbol.asyncIterator]();
let asked = 0;

/** What is waited for — or a failure when it takes too long. */
async function within(ms, awaited, what) {
  let timer;
  const late = new Promise((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`${what} within ${ms} ms`)), ms);
  });
  try {
    return await Promise.race([awaited, late]);
  } finally {
    clearTimeout(timer);
  }
}

/** One request, and the result the server writes for it — its output is one message a line, in order here. */
async function ask(method, params) {
  asked += 1;
  server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id: asked, method, params })}\n`);
  const { value, done } = await within(ANSWER_WITHIN_MS, answers.next(), `${method}: no answer`);
  if (done) throw new Error(`the server ended before answering ${method}`);
  const answer = JSON.parse(value);
  if (answer.id !== asked) throw new Error(`${method}: the answer is for request ${answer.id}, not ${asked}`);
  if (answer.error !== undefined) throw new Error(`${method}: ${answer.error.message}`);
  return answer.result;
}

/** A tool's answer: its text, parsed when it is data. */
async function call(name, args = {}) {
  const result = await ask("tools/call", { name, arguments: args });
  const [{ text }] = result.content;
  return {
    failed: result.isError === true,
    text,
    data: text.startsWith("{") || text.startsWith("[") ? JSON.parse(text) : text,
  };
}

function expect(what, held) {
  if (!held) throw new Error(`MCP check failed: ${what}`);
  console.log(`  ok  ${what}`);
}

try {
  const hello = await ask("initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "check", version: "0" },
  });
  server.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);
  expect(
    "the server says who it is and what it speaks",
    hello.serverInfo.name === "wirework" && hello.protocolVersion === "2025-06-18",
  );

  const { tools } = await ask("tools/list");
  const names = tools.map((tool) => tool.name);
  expect(
    `it offers its five tools (${names.join(", ")})`,
    names.join() === "guide,catalog_find,catalog_get,page_get,page_check",
  );
  expect(
    "every tool only reads, and says so",
    tools.every((tool) => tool.annotations.readOnlyHint === true),
  );
  // What every session pays for: the tools' own words, kept short.
  const budget = JSON.stringify(tools).length;
  expect(`the tools' descriptions fit their budget (${budget} of 4000 characters)`, budget < 4000);

  const guide = await call("guide");
  expect(
    "guide is the rules and the recipes, without the catalog",
    guide.text.includes("## Rules") &&
      guide.text.includes("### Let rows be selected with checkboxes") &&
      !guide.text.includes("## The catalog"),
  );

  const found = await call("catalog_find", { query: "table", sort: "widget" });
  expect(
    "catalog_find lists the three tables as widgets",
    ["ag-grid-table", "antd-infinite-table", "antd-table"].every((type) =>
      found.data.entries.some((entry) => entry.name === type),
    ),
  );
  const everything = await call("catalog_find");
  expect(
    "a search without words is capped, and counts the rest",
    everything.data.entries.length === 20 && everything.data.more > 0,
  );
  const own = await call("catalog_find", { query: "selection/act-on-selected", sort: "action" });
  expect(
    "a page's own action says whose it is",
    own.data.entries.some((entry) => entry.description.includes('(for the page "selection")')),
  );

  const table = await call("catalog_get", { sort: "widget", name: "antd-table" });
  expect(
    "catalog_get describes a widget: the table's rowSelection setting and its toolbar-action event",
    table.data.settings.some(
      (setting) => setting.name === "rowSelection" && setting.options.join() === "none,multiple",
    ) &&
      table.data.events.some(
        (event) => event.name === "toolbar-action" && event.payload.join() === "name,detail,keys,rows",
      ),
  );
  const button = await call("catalog_get", { sort: "table/row-actions", name: "button" });
  expect(
    "catalog_get knows the names a table takes, the grid table among the kinds that take them",
    button.data.point === "table/row-actions" && button.data.acceptedBy.includes("grid-table"),
  );
  const missing = await call("catalog_get", { sort: "widget", name: "no-such-widget" });
  expect(
    "an entry that is not there is an answer that says so",
    missing.failed && missing.text.includes('There is no widget "no-such-widget"'),
  );

  const page = await call("page_get", { page: "selection" });
  expect(
    "page_get gives a page's file",
    page.data.kind === "wirework-page" && page.data.widgets["widgets.selection.table"] !== undefined,
  );
  const nowhere = await call("page_get", { page: "nowhere" });
  expect(
    "a page that is not there is an answer that names the pages",
    nowhere.failed && nowhere.text.includes("The pages: pagination"),
  );

  const same = await call("page_check", { page: "selection", file: page.data });
  expect("page_check accepts the page as it is", same.data.ok === true);
  const draft = structuredClone(page.data);
  draft.widgets["widgets.selection.table"].default.rowSelection = "several";
  const refused = await call("page_check", { page: "selection", file: draft });
  expect(
    "page_check refuses a setting the table does not have, by name",
    refused.data.ok === false && refused.data.problem.includes("rowSelection"),
  );
  const button2 = structuredClone(page.data);
  button2.widgets["widgets.selection.table"].default.toolbar.push({ name: "button", params: { label: "No id" } });
  const unnamed = await call("page_check", { page: "selection", file: button2 });
  expect(
    "page_check refuses a button described wrongly, at its place",
    unnamed.data.ok === false && unnamed.data.problem.includes("params.id"),
  );
  const other = await call("page_check", { page: "roles", file: page.data });
  expect(
    "page_check refuses a file of another page",
    other.data.ok === false && other.data.problem.includes('the page "selection"'),
  );

  const { resources } = await ask("resources/list");
  expect(
    "the instructions, the catalog and every page are resources",
    ["wirework://instructions", "wirework://catalog", "wirework://pages/selection"].every((uri) =>
      resources.some((resource) => resource.uri === uri),
    ),
  );
  const read = await ask("resources/read", { uri: "wirework://pages/selection" });
  expect("a page is read as a resource", JSON.parse(read.contents[0].text).page === "selection");

  server.stdin.end();
  const code = await within(END_WITHIN_MS, ended, "the server did not end with its input");
  expect("the server ends when its input does, without an error", code === 0);
  console.log("The MCP server answers as the application does.");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  server.stdin.end();
  server.kill();
}
