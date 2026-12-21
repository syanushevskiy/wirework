/**
 * An application-defined contract: a DOCUMENT to read — a text in Markdown
 * at the `text` port, drawn with its headings, lists and code; its sections
 * listed above it, each a jump to it; a Copy and a Download of the text as
 * it is. Nothing is written: the two events only say what the reader did.
 */
import { z } from "zod";
import { defineContract } from "@wirework/schema";

export const documentContract = defineContract({
  kind: "document",
  description:
    "A text to read — Markdown drawn with its headings, lists and code — with its sections listed, a Copy and a Download",
  io: {
    inputs: {
      text: { description: "Store path holding the text, in Markdown", value: z.string(), default: "" },
    },
  },
  events: {
    downloaded: {
      description: "Fired when the text was handed to the browser as a file; carries the file's name",
      payload: z.object({ fileName: z.string() }),
    },
    copied: {
      description: "Fired when the text was copied; carries how many characters it has",
      payload: z.object({ characters: z.number() }),
    },
  },
  settings: z.object({
    label: z.string().min(1).default("Document").describe("What the document is named"),
    fileName: z
      .string()
      // A TEXT file's name and nothing else: the setting is one a view may hold, and what is saved must stay a
      // text the reader's machine opens as text — never `x.html`, never something it would run.
      .regex(/^\w[\w.-]*\.(md|txt)$/, "A text file's name: letters, digits, dots, dashes, ending .md or .txt")
      .default("document.md")
      .describe("The name of the file Download saves — a text file, ending .md or .txt"),
    contents: z.boolean().default(true).describe("List the text's sections above it, each a jump to it"),
  }),
  preview: {
    seed: { preview: { text: "# A title\n\nSome words, with `code` among them.\n\n- one\n- two" } },
    viewModel: { inputs: { text: "preview.text" }, label: "Document", contents: false },
  },
});
