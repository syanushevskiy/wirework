/**
 * MCP's stdio transport: one JSON message a LINE, in and out. What carries
 * the lines is given, not assumed — a process hands its standard input and
 * output, a test two streams of its own — so nothing here imports Node.
 *
 * The output carries messages and NOTHING else: whatever the server wants
 * to say of itself goes to the standard error, never here.
 */
import type { McpServer } from "./protocol";

/** Chunks of text or bytes, as a readable stream gives them. */
export type LineInput = AsyncIterable<string | Uint8Array>;
/** Where an answer is written, a line at a time. */
export interface LineOutput {
  write(text: string): unknown;
}

const PARSE_ERROR = { jsonrpc: "2.0", id: null, error: { code: -32700, message: "Not JSON" } };

/**
 * Serve until the input ends: every line is one message, answered in the
 * order the answers are ready. A line that is not JSON is told so; an empty
 * one is skipped.
 */
export async function serveLines(server: McpServer, input: LineInput, output: LineOutput): Promise<void> {
  const decoder = new TextDecoder();
  const pending = new Set<Promise<void>>();
  const send = (message: unknown): void => void output.write(`${JSON.stringify(message)}\n`);

  const take = (line: string): void => {
    if (line.trim() === "") return;
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      return send(PARSE_ERROR);
    }
    const answered = server.handle(message).then(
      (answer) => {
        if (answer !== undefined) send(answer);
      },
      // A server answers its own failures; one that throws all the same must not take the process with it.
      (error: unknown) =>
        send({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32603, message: error instanceof Error ? error.message : String(error) },
        }),
    );
    pending.add(answered);
    void answered.finally(() => pending.delete(answered));
  };

  let rest = "";
  for await (const chunk of input) {
    const lines = (rest + (typeof chunk === "string" ? chunk : decoder.decode(chunk, { stream: true }))).split("\n");
    rest = lines.pop() ?? "";
    lines.forEach(take);
  }
  take(rest);
  await Promise.all(pending);
}
