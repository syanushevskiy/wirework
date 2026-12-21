/**
 * What carries the MCP server's messages (doc/ADR/0030-mcp-server.md) — the
 * part `scripts/serve.mjs` loads ONCE and keeps: it imports nothing of the
 * application, so a page file an agent left broken cannot take the process
 * down. The application's own server (mcp.ts) is asked for at every message
 * through `freshServer`, which answers why when it cannot be made.
 */
export { freshServer, serveLines } from "@wirework/mcp";
