/**
 * The names of the files the application's instructions for an AI agent
 * are: the text whole, and the catalog as data. THE ONE LIST OF THEM — what
 * makes the files (application.ts), the service that gives them to an action
 * (services.ts) and the page that hands them out all read it. Names alone:
 * this file imports nothing.
 */
export const INSTRUCTION_FILES = ["instructions.md", "catalog.json"] as const;
export type InstructionFile = (typeof INSTRUCTION_FILES)[number];
