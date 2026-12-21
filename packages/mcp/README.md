# @wirework/mcp

A Model Context Protocol server with nothing in it but the protocol: an
application says which TOOLS and RESOURCES it has, as plain functions, and
this package speaks MCP for them over standard input and output. No
dependency, no network, and no knowledge of Wirework's pages — what a tool
answers is the application's (doc/ADR/0030-mcp-server.md).

```ts
import { createMcpServer, serveLines } from "@wirework/mcp";

const server = createMcpServer({
  name: "my-application",
  version: "1.0.0",
  instructions: "Read `guide` once; check every page with `page_check`.",
  tools: [
    {
      name: "catalog_get",
      description: "One entry of the catalog, whole",
      input: {
        properties: { name: { type: "string", description: "The entry's name" } },
        required: ["name"],
      },
      readOnly: true,
      handler: ({ name }) => catalog.widgets.find((widget) => widget.type === name),
    },
  ],
  resources: [
    {
      uri: "my://catalog",
      name: "Catalog",
      description: "Everything there is to use",
      mimeType: "application/json",
      read: () => JSON.stringify(catalog),
    },
  ],
});

await serveLines(server, process.stdin, process.stdout);
```

- `createMcpServer(input)` gives `{ handle(message) }`: one parsed JSON-RPC
  message in, its answer out — or `undefined` for a notification. Pure, so
  it is tested without a process. It speaks `initialize`, `ping`,
  `tools/list`, `tools/call`, `resources/list` and `resources/read`
  (`MCP_PROTOCOL_VERSIONS`: 2025-06-18, 2025-03-26, 2024-11-05); anything
  else is "method not found". A batch (a list of messages) is answered as
  a list. A failure of the server's own — a resource that cannot be read —
  is an internal error (`-32603`), never the client's wrong parameters; a
  resource that is not there is MCP's `-32002`.
- A tool's `handler` returns its answer as data: a text goes out as it is,
  anything else as JSON on one line. A handler that THROWS is an answer
  too (`isError` with the message), never a protocol error — the model
  reads why. A tool's arguments are checked against its `input` first: one
  it must be given missing, one of another type, or one it does not take
  is refused (`-32602`).
- `freshServer(current)` is a server made anew for every message — for
  answers that come from files which change while the server runs:
  `current` gives the server as things are now (the same one while nothing
  changed). When it throws, a request is answered with why (`-32603`) and
  the next message asks again.
- A tool says whether it only reads (`readOnly` → `readOnlyHint`); a client
  may run such a tool without asking.
- `serveLines(server, input, output)` is the stdio transport: a line in is a
  message, a line out an answer. `input` is anything that yields chunks of
  text or bytes, `output` anything with `write(text)`. The output carries
  messages and nothing else — say everything else on the standard error.

The playground's server is `apps/playground/src/ai/` (its tools) and
`apps/playground/scripts/mcp.mjs` (the process); `.mcp.json` at the
repository's root names it for a client.
