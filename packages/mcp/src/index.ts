/**
 * @wirework/mcp — a Model Context Protocol server with nothing in it but the
 * protocol (doc/ADR/0030-mcp-server.md): an application says which TOOLS and
 * RESOURCES it has, as plain functions, and this package speaks MCP for
 * them over standard input and output. No dependency, no network, no
 * knowledge of Wirework's pages: what a tool answers is the application's.
 */
export { MCP_PROTOCOL_VERSIONS, createMcpServer, freshServer } from "./protocol";
export type { JsonObject, McpResource, McpServer, McpServerInput, McpTool, ToolInput } from "./protocol";
export { serveLines } from "./stdio";
export type { LineInput, LineOutput } from "./stdio";
