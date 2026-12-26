/**
 * The files the application's instructions for an AI agent are, as the page
 * "AI instructions" uses them: the text it shows, and what each is saved as.
 * Their names are the application's one list (`INSTRUCTION_FILES`) — a file
 * added there and not here does not compile. Plain names, no piece.
 */
import type { InstructionFile } from "@app/services";

/** Where the page keeps the text it shows. */
export const INSTRUCTIONS = "ai.instructions";

/** The text: the guide, the recipes and the catalog. */
export const INSTRUCTIONS_FILE: InstructionFile = "instructions.md";

/** What each is saved as, and as what kind of text. */
export const DOWNLOADS: Readonly<Record<InstructionFile, { saveAs: string; type: string }>> = {
  "instructions.md": { saveAs: "wirework.ai-instructions.md", type: "text/markdown" },
  "catalog.json": { saveAs: "wirework.catalog.json", type: "application/json" },
};
