/**
 * The transport: a line in is a message, a line out an answer — however the
 * bytes are cut into chunks, and whatever a line holds.
 */
import { describe, expect, it } from "vitest";
import { createMcpServer, type McpServer } from "../protocol";
import { serveLines } from "../stdio";

/** The answers a `held` call waits for, by the name it was called with: the test lets each go when it chooses. */
const held = new Map<string, () => void>();

const server = createMcpServer({
  name: "test",
  version: "1",
  tools: [
    {
      name: "held",
      description: "Answers when the test lets it",
      input: { properties: { name: { type: "string", description: "Which" } } },
      readOnly: true,
      handler: ({ name }) => new Promise((resolve) => held.set(String(name), () => resolve({ name }))),
    },
  ],
});

/**
 * What comes in, as the chunks given; what went out, parsed line by line. `afterwards` runs once every chunk was
 * taken, before the input ends.
 */
async function exchange(
  chunks: (string | Uint8Array)[],
  { afterwards = () => undefined, by = server }: { afterwards?: () => void; by?: McpServer } = {},
): Promise<unknown[]> {
  const written: string[] = [];
  async function* input() {
    yield* chunks;
    afterwards();
  }
  await serveLines(by, input(), { write: (text) => written.push(text) });
  expect(written.every((line) => line.endsWith("\n") && !line.slice(0, -1).includes("\n"))).toBe(true);
  return written.map((line) => JSON.parse(line) as unknown);
}

const ping = (id: number) => JSON.stringify({ jsonrpc: "2.0", id, method: "ping" });

describe("serveLines", () => {
  it("answers every line, and nothing for a notification or an empty line", async () => {
    const note = JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" });
    expect(await exchange([`${ping(1)}\n${note}\n\n${ping(2)}\n`])).toEqual([
      { jsonrpc: "2.0", id: 1, result: {} },
      { jsonrpc: "2.0", id: 2, result: {} },
    ]);
  });

  it("puts a message together from the chunks it arrives in — bytes too, and a last line without its end", async () => {
    const line = ping(7);
    const bytes = new TextEncoder().encode(`${ping(8)}\n${ping(9)}`);
    expect(await exchange([line.slice(0, 10), `${line.slice(10)}\n`, bytes.slice(0, 5), bytes.slice(5)])).toEqual([
      { jsonrpc: "2.0", id: 7, result: {} },
      { jsonrpc: "2.0", id: 8, result: {} },
      { jsonrpc: "2.0", id: 9, result: {} },
    ]);
  });

  it("tells a line that is not JSON so, and goes on", async () => {
    expect(await exchange([`{nope\n${ping(3)}\n`])).toEqual([
      { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Not JSON" } },
      { jsonrpc: "2.0", id: 3, result: {} },
    ]);
  });

  it("waits for the answers still on their way when the input ends, a fast one not held back by a slow one", async () => {
    const call = (id: number, name: string) =>
      JSON.stringify({ jsonrpc: "2.0", id, method: "tools/call", params: { name: "held", arguments: { name } } });
    // The second call's answer is ready first: it goes out first, and the first is still waited for.
    const answers = await exchange([`${call(1, "slow")}\n${call(2, "fast")}\n`], {
      afterwards: () => {
        held.get("fast")?.();
        held.get("slow")?.();
      },
    });
    expect(answers.map((answer) => (answer as { id: number }).id)).toEqual([2, 1]);
  });

  it("answers a batch on one line, as a list", async () => {
    expect(await exchange([`[${ping(1)},${ping(2)}]\n`])).toEqual([
      [
        { jsonrpc: "2.0", id: 1, result: {} },
        { jsonrpc: "2.0", id: 2, result: {} },
      ],
    ]);
  });

  it("says so when the server itself throws, and goes on", async () => {
    let calls = 0;
    const broken: McpServer = {
      handle: (message) => {
        calls += 1;
        return calls === 1 ? Promise.reject(new Error("out of order")) : server.handle(message);
      },
    };
    expect(await exchange([`${ping(1)}\n${ping(2)}\n`], { by: broken })).toEqual([
      { jsonrpc: "2.0", id: null, error: { code: -32603, message: "out of order" } },
      { jsonrpc: "2.0", id: 2, result: {} },
    ]);
  });
});
