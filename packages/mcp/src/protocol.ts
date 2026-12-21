/**
 * The Model Context Protocol, as much of it as a server of TOOLS and
 * RESOURCES needs (doc/ADR/0030-mcp-server.md): JSON-RPC 2.0 messages in,
 * answers out. Pure — `handle` takes one parsed message and gives back the
 * answer, or nothing for a notification — so it is tested without a
 * process, and whatever carries the messages (stdio.ts) knows nothing of
 * what they mean.
 *
 * What it speaks: `initialize` (the version asked for when it is one of
 * `MCP_PROTOCOL_VERSIONS`, else the newest), `ping`, `tools/list`,
 * `tools/call`, `resources/list`, `resources/read`. Anything else is
 * "method not found" — a client is told the truth about what is here. A
 * BATCH (a list of messages, which one of the versions spoken lets a client
 * send) is answered as a list, each message as it would be alone.
 *
 * Two rules of the server (the record's "Rules"):
 *  - a tool's ANSWER is data: the value its handler returns — a text as it
 *    is, anything else as JSON — and a handler that throws is an answer
 *    too (`isError`), never a protocol error, so the model reads why;
 *  - a tool's DESCRIPTION is the fixed text it was made with: nothing an
 *    application's data says ever becomes one.
 */

/** The protocol versions this server speaks, newest first. */
export const MCP_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const;

export type JsonObject = Record<string, unknown>;

/** What a tool takes: its arguments by name — each a text, a number, a flag or an object — and which it must be given. */
export interface ToolInput {
  properties: Record<string, { type: "string" | "number" | "boolean" | "object"; description: string }>;
  required?: readonly string[];
}

export interface McpTool {
  /** `snake_case`, as clients show it. */
  name: string;
  /** What it answers and when to call it: every session reads this, so it is short. */
  description: string;
  input: ToolInput;
  /** A tool that changes nothing says so, and a client may run it without asking. */
  readOnly: boolean;
  /** The answer, as data. A thrown error is the answer "it failed, because…". */
  handler: (args: JsonObject) => unknown;
}

export interface McpResource {
  uri: string;
  name: string;
  description: string;
  mimeType: string;
  read: () => string | Promise<string>;
}

export interface McpServerInput {
  name: string;
  version: string;
  /** What the server is for, said once to the client when it connects. */
  instructions?: string;
  tools: readonly McpTool[];
  resources?: readonly McpResource[];
}

export interface McpServer {
  /**
   * One parsed message in: its answer, or undefined when it asked for none (a notification). A batch in: the
   * answers of its messages that asked for one, as a list — or undefined when none did.
   */
  handle(message: unknown): Promise<JsonObject | JsonObject[] | undefined>;
}

/** JSON-RPC's own codes. */
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;
/** The server's own failure: nothing the client sent was wrong. */
const INTERNAL_ERROR = -32603;
/** MCP's own code for a resource that is not there. */
const RESOURCE_NOT_FOUND = -32002;

/** A request the server refuses: the code and the words that go back. */
class Refusal extends Error {
  constructor(
    readonly code: number,
    message: string,
  ) {
    super(message);
  }
}

const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const errorText = (error: unknown): string => (error instanceof Error ? error.message : String(error));

/** The first thing wrong with a tool's arguments, or undefined: one it must be given is missing, or one is of another type. */
function argumentProblem({ properties, required = [] }: ToolInput, args: JsonObject): string | undefined {
  const missing = required.find((name) => !Object.hasOwn(args, name) || args[name] === undefined);
  if (missing !== undefined) return `"${missing}" is required`;
  for (const [name, value] of Object.entries(args)) {
    // The tool's OWN arguments: a name every object answers to ("constructor") is not one of them.
    const expected = Object.hasOwn(properties, name) ? properties[name]?.type : undefined;
    if (expected === undefined) return `"${name}" is not an argument of this tool`;
    if (expected === "object" ? !isObject(value) : typeof value !== expected) return `"${name}" must be a ${expected}`;
  }
  return undefined;
}

export function createMcpServer({ name, version, instructions, tools, resources = [] }: McpServerInput): McpServer {
  const listedTools = tools.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: {
      type: "object",
      properties: tool.input.properties,
      required: [...(tool.input.required ?? [])],
      additionalProperties: false,
    },
    annotations: { readOnlyHint: tool.readOnly },
  }));

  async function callTool(params: JsonObject): Promise<JsonObject> {
    const tool = tools.find((candidate) => candidate.name === params["name"]);
    if (tool === undefined) throw new Refusal(INVALID_PARAMS, `There is no tool "${String(params["name"])}"`);
    const args = params["arguments"] ?? {};
    if (!isObject(args)) throw new Refusal(INVALID_PARAMS, `${tool.name}: the arguments must be an object`);
    const problem = argumentProblem(tool.input, args);
    if (problem !== undefined) throw new Refusal(INVALID_PARAMS, `${tool.name}: ${problem}`);
    try {
      const answer: unknown = await tool.handler(args);
      // A text is the answer as it is; anything else is data, as JSON — on one line: a model reads it as well, and
      // every space of an indent is paid for.
      return { content: [{ type: "text", text: typeof answer === "string" ? answer : JSON.stringify(answer) }] };
    } catch (error) {
      // The model reads why and may try again: a failed tool is an answer, not a broken protocol.
      return { content: [{ type: "text", text: errorText(error) }], isError: true };
    }
  }

  async function readResource(params: JsonObject): Promise<JsonObject> {
    const resource = resources.find((candidate) => candidate.uri === params["uri"]);
    if (resource === undefined) {
      throw new Refusal(RESOURCE_NOT_FOUND, `There is no resource "${String(params["uri"])}"`);
    }
    return { contents: [{ uri: resource.uri, mimeType: resource.mimeType, text: await resource.read() }] };
  }

  /** What a method answers; a method that is not here is refused by name. */
  async function answer(method: string, params: JsonObject): Promise<JsonObject> {
    if (method === "initialize") {
      const asked = params["protocolVersion"];
      const spoken = MCP_PROTOCOL_VERSIONS.find((known) => known === asked) ?? MCP_PROTOCOL_VERSIONS[0];
      return {
        protocolVersion: spoken,
        capabilities: { tools: {}, ...(resources.length === 0 ? {} : { resources: {} }) },
        serverInfo: { name, version },
        ...(instructions === undefined ? {} : { instructions }),
      };
    }
    if (method === "ping") return {};
    if (method === "tools/list") return { tools: listedTools };
    if (method === "tools/call") return callTool(params);
    if (method === "resources/list") {
      return { resources: resources.map(({ read: _read, ...listed }) => listed) };
    }
    if (method === "resources/read") return readResource(params);
    throw new Refusal(METHOD_NOT_FOUND, `This server has no method "${method}"`);
  }

  async function one(message: unknown): Promise<JsonObject | undefined> {
    if (!isObject(message) || message["jsonrpc"] !== "2.0" || typeof message["method"] !== "string") {
      return refused(isObject(message) ? message["id"] : undefined, INVALID_REQUEST, "Not a JSON-RPC 2.0 request");
    }
    const { id, method, params } = message;
    // A notification asks for no answer — and gets none, whatever it says. (An id of 0 or null is an id.)
    if (id === undefined) return undefined;
    try {
      return { jsonrpc: "2.0", id, result: await answer(method, isObject(params) ? params : {}) };
    } catch (error) {
      // What the client asked wrongly is refused by its own code; anything else is this server's failure.
      return refused(id, error instanceof Refusal ? error.code : INTERNAL_ERROR, errorText(error));
    }
  }

  return {
    async handle(message) {
      if (!Array.isArray(message)) return one(message);
      if (message.length === 0) return refused(undefined, INVALID_REQUEST, "An empty batch");
      const answers = (await Promise.all(message.map(one))).filter((made) => made !== undefined);
      return answers.length === 0 ? undefined : answers;
    },
  };
}

/** An error's answer; a message that had no id to answer under is answered under null. */
const refused = (id: unknown, code: number, message: string): JsonObject => ({
  jsonrpc: "2.0",
  id: id ?? null,
  error: { code, message },
});

/**
 * A server MADE ANEW FOR EVERY MESSAGE — for one whose answers come from files that change while it runs (an
 * application's source, edited by the agent that is asking): `current` gives the server as things are now, and is
 * free to give the same one while nothing changed. When it cannot be made — the source is broken — a request is
 * answered with why, a notification with nothing, and the next message asks again.
 */
export function freshServer(current: () => McpServer | Promise<McpServer>): McpServer {
  return {
    async handle(message) {
      let server: McpServer;
      try {
        server = await current();
      } catch (error) {
        const asksNothing = isObject(message) && typeof message["method"] === "string" && message["id"] === undefined;
        if (asksNothing) return undefined;
        const id = isObject(message) ? message["id"] : undefined;
        return refused(id, INTERNAL_ERROR, `The application cannot be read as it is now: ${errorText(error)}`);
      }
      return server.handle(message);
    },
  };
}
