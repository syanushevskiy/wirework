/**
 * The protocol, message by message: what a client is told when it connects,
 * what it may call, and every way a request is refused — in JSON-RPC's own
 * words, or, for a tool that failed, as an answer the model can read.
 */
import { describe, expect, it } from "vitest";
import { MCP_PROTOCOL_VERSIONS, createMcpServer, freshServer, type McpTool } from "../protocol";

const echo: McpTool = {
  name: "echo",
  description: "Says it back",
  input: {
    properties: {
      text: { type: "string", description: "What to say" },
      times: { type: "number", description: "How often" },
      about: { type: "object", description: "Anything" },
    },
    required: ["text"],
  },
  readOnly: true,
  handler: ({ text, times }) => ({ said: Array.from({ length: Number(times ?? 1) }, () => text) }),
};
const failing: McpTool = {
  name: "fail",
  description: "Always fails",
  input: { properties: {} },
  readOnly: false,
  handler: () => {
    throw new Error("the page is not there");
  },
};
const server = createMcpServer({
  name: "test",
  version: "1.2.3",
  instructions: "Ask before you write.",
  tools: [echo, failing],
  resources: [
    { uri: "test://guide", name: "Guide", description: "The guide", mimeType: "text/markdown", read: () => "# Guide" },
  ],
});
const ask = (method: string, params?: unknown, id: unknown = 1) =>
  server.handle({ jsonrpc: "2.0", id, method, ...(params === undefined ? {} : { params }) });

describe("createMcpServer", () => {
  it("answers initialize with the version asked for when it speaks it, else its newest — and what it has", async () => {
    expect(await ask("initialize", { protocolVersion: "2024-11-05" })).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: {
        protocolVersion: "2024-11-05",
        capabilities: { tools: {}, resources: {} },
        serverInfo: { name: "test", version: "1.2.3" },
        instructions: "Ask before you write.",
      },
    });
    const future = await ask("initialize", { protocolVersion: "2099-01-01" });
    expect(future).toMatchObject({ result: { protocolVersion: MCP_PROTOCOL_VERSIONS[0] } });
    // A server of tools alone claims no resources.
    const bare = createMcpServer({ name: "bare", version: "0", tools: [] });
    expect(await bare.handle({ jsonrpc: "2.0", id: 1, method: "initialize" })).toMatchObject({
      result: { capabilities: { tools: {} } },
    });
  });

  it("gives no answer to a notification, and answers ping with nothing", async () => {
    expect(await server.handle({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeUndefined();
    expect(await ask("ping")).toEqual({ jsonrpc: "2.0", id: 1, result: {} });
  });

  it("lists its tools with what they take and whether they only read", async () => {
    expect(await ask("tools/list")).toMatchObject({
      result: {
        tools: [
          {
            name: "echo",
            description: "Says it back",
            inputSchema: { type: "object", required: ["text"], additionalProperties: false },
            annotations: { readOnlyHint: true },
          },
          { name: "fail", annotations: { readOnlyHint: false } },
        ],
      },
    });
  });

  it("calls a tool and answers with its data as JSON text", async () => {
    const answer = await ask("tools/call", { name: "echo", arguments: { text: "hi", times: 2 } }, "a");
    expect(answer).toEqual({
      jsonrpc: "2.0",
      id: "a",
      // On one line: an indent is characters every session pays for.
      result: { content: [{ type: "text", text: '{"said":["hi","hi"]}' }] },
    });
  });

  it("takes 0 and null for the ids they are: a request, answered under that id", async () => {
    expect(await ask("ping", undefined, 0)).toEqual({ jsonrpc: "2.0", id: 0, result: {} });
    expect(await ask("ping", undefined, null)).toEqual({ jsonrpc: "2.0", id: null, result: {} });
  });

  it("answers a text as it is", async () => {
    const guide = createMcpServer({
      name: "g",
      version: "1",
      tools: [
        {
          name: "guide",
          description: "The guide",
          input: { properties: {} },
          readOnly: true,
          handler: () => "# Guide\n",
        },
      ],
    });
    expect(
      await guide.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "guide" } }),
    ).toMatchObject({
      result: { content: [{ type: "text", text: "# Guide\n" }] },
    });
  });

  it("answers a tool that failed as an answer the model reads, not as a protocol error", async () => {
    expect(await ask("tools/call", { name: "fail" })).toEqual({
      jsonrpc: "2.0",
      id: 1,
      result: { content: [{ type: "text", text: "the page is not there" }], isError: true },
    });
  });

  it("refuses a tool it does not have and arguments the tool does not take", async () => {
    const refused = (message: string) => ({ error: { code: -32602, message } });
    expect(await ask("tools/call", { name: "nope" })).toMatchObject(refused('There is no tool "nope"'));
    expect(await ask("tools/call", { name: "echo", arguments: {} })).toMatchObject(refused('echo: "text" is required'));
    expect(await ask("tools/call", { name: "echo", arguments: { text: 5 } })).toMatchObject(
      refused('echo: "text" must be a string'),
    );
    expect(await ask("tools/call", { name: "echo", arguments: { text: "x", about: [] } })).toMatchObject(
      refused('echo: "about" must be a object'),
    );
    expect(await ask("tools/call", { name: "echo", arguments: { text: "x", loud: true } })).toMatchObject(
      refused('echo: "loud" is not an argument of this tool'),
    );
    expect(await ask("tools/call", { name: "echo", arguments: "text" })).toMatchObject(
      refused("echo: the arguments must be an object"),
    );
    // A name every object answers to is no argument of the tool — and no way around what it must be given.
    for (const name of ["constructor", "toString", "__proto__"]) {
      const args: unknown = JSON.parse(`{ "text": "x", "${name}": "y" }`);
      expect(await ask("tools/call", { name: "echo", arguments: args })).toMatchObject(
        refused(`echo: "${name}" is not an argument of this tool`),
      );
    }
    const inherited: unknown = JSON.parse('{ "__proto__": { "text": "x" } }');
    expect(await ask("tools/call", { name: "echo", arguments: inherited })).toMatchObject({ error: { code: -32602 } });
  });

  it("says a failure of its own is its own: an internal error, not the client's wrong arguments", async () => {
    const broken = createMcpServer({
      name: "b",
      version: "1",
      tools: [],
      resources: [
        {
          uri: "test://gone",
          name: "Gone",
          description: "Cannot be read",
          mimeType: "text/plain",
          read: () => {
            throw new Error("the disk is gone");
          },
        },
      ],
    });
    expect(
      await broken.handle({ jsonrpc: "2.0", id: 1, method: "resources/read", params: { uri: "test://gone" } }),
    ).toEqual({ jsonrpc: "2.0", id: 1, error: { code: -32603, message: "the disk is gone" } });
  });

  it("lists and reads its resources", async () => {
    expect(await ask("resources/list")).toMatchObject({
      result: {
        resources: [{ uri: "test://guide", name: "Guide", description: "The guide", mimeType: "text/markdown" }],
      },
    });
    expect(await ask("resources/read", { uri: "test://guide" })).toMatchObject({
      result: { contents: [{ uri: "test://guide", mimeType: "text/markdown", text: "# Guide" }] },
    });
    // MCP's own code for a resource that is not there.
    expect(await ask("resources/read", { uri: "test://nope" })).toMatchObject({ error: { code: -32002 } });
  });

  it("says a method it does not have is not there, and a message that is no request is none", async () => {
    expect(await ask("prompts/list")).toMatchObject({
      error: { code: -32601, message: 'This server has no method "prompts/list"' },
    });
    expect(await server.handle({ id: 4, method: "ping" })).toMatchObject({ id: 4, error: { code: -32600 } });
    expect(await server.handle("ping")).toMatchObject({ id: null, error: { code: -32600 } });
  });

  it("answers a batch as a list: each message as it would be alone, a notification with nothing", async () => {
    expect(
      await server.handle([
        { jsonrpc: "2.0", id: 1, method: "ping" },
        { jsonrpc: "2.0", method: "notifications/initialized" },
        { jsonrpc: "2.0", id: 2, method: "prompts/list" },
        "ping",
      ]),
    ).toMatchObject([
      { id: 1, result: {} },
      { id: 2, error: { code: -32601 } },
      { id: null, error: { code: -32600 } },
    ]);
    // Nothing but notifications asks for no answer at all; an empty batch is no request.
    expect(await server.handle([{ jsonrpc: "2.0", method: "notifications/initialized" }])).toBeUndefined();
    expect(await server.handle([])).toMatchObject({ id: null, error: { code: -32600 } });
  });
});

describe("freshServer", () => {
  it("asks for the server at every message, so an answer is of things as they are now", async () => {
    let words = "first";
    const made = () =>
      createMcpServer({
        name: "fresh",
        version: "1",
        tools: [{ name: "say", description: "Says", input: { properties: {} }, readOnly: true, handler: () => words }],
      });
    const fresh = freshServer(made);
    const say = { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "say" } };
    expect(await fresh.handle(say)).toMatchObject({ result: { content: [{ text: "first" }] } });
    words = "second";
    expect(await fresh.handle(say)).toMatchObject({ result: { content: [{ text: "second" }] } });
  });

  it("answers why when the server cannot be made, nothing to a notification — and asks again next time", async () => {
    let broken = true;
    const fresh = freshServer(() => {
      if (broken) throw new Error("widgets.json: unexpected end of JSON");
      return server;
    });
    expect(await fresh.handle({ jsonrpc: "2.0", id: 7, method: "ping" })).toEqual({
      jsonrpc: "2.0",
      id: 7,
      error: {
        code: -32603,
        message: "The application cannot be read as it is now: widgets.json: unexpected end of JSON",
      },
    });
    expect(await fresh.handle({ jsonrpc: "2.0", method: "notifications/initialized" })).toBeUndefined();
    broken = false;
    expect(await fresh.handle({ jsonrpc: "2.0", id: 8, method: "ping" })).toEqual({
      jsonrpc: "2.0",
      id: 8,
      result: {},
    });
  });
});
