/**
 * The application's instructions for an AI agent, as FILES — what
 * `scripts/ai-instructions.mjs` writes into `doc/ai/` at build time
 * (doc/ADR/0032-ai-instructions.md). The host is booted exactly as the
 * browser boots it — the same registrations, nothing rendered, no page
 * opened — so the files say what the running application has. (The running
 * application makes the same two for its page "AI instructions":
 * `applicationFiles`.)
 */
import { boot } from "../host/boot";
import { applicationFiles } from "./application";

/** The files of `doc/ai/`, by name: the instructions whole, and the catalog as data. */
export const instructionFiles = (): Record<string, string> =>
  // Nothing navigates while nothing is shown.
  applicationFiles(boot({ navigator: { go: () => undefined } }));
