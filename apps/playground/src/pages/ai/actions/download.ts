/**
 * One of the application's own files for an AI agent, handed to the browser
 * to save: a button's reaction names which — `with: { "file":
 * "catalog.json" }`. Only the files the application has
 * (`INSTRUCTION_FILES`): the name comes from the page's JSON, which an
 * imported page file may hold too, so it is read as data here and anything
 * else is refused.
 */
import { z } from "zod";
import { downloadTextFile } from "@wirework/builder";
import { INSTRUCTION_FILES, defineAction } from "@app/services";
import { DOWNLOADS } from "../shared/files";

const params = z.object({
  file: z.enum(INSTRUCTION_FILES).describe("Which file: the instructions as one text, or the catalog as data"),
});

export default defineAction({
  name: "ai/download",
  description: "Save one of the application's files for an AI agent — the instructions as text, the catalog as data",
  params,
  uses: ["describe"],
  handler:
    ({ describe }) =>
    ({ args }) => {
      const asked = params.safeParse(args);
      if (!asked.success) {
        throw new Error(`ai/download needs with: { "file": one of ${INSTRUCTION_FILES.join(", ")} }`);
      }
      const { saveAs, type } = DOWNLOADS[asked.data.file];
      downloadTextFile(saveAs, describe()[asked.data.file], type);
    },
});
