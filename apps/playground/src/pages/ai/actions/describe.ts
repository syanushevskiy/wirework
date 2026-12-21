/**
 * The page's `load`: the application is asked what it says of itself to an
 * AI agent — the guide, the recipes and the catalog as one text, made from
 * the registries at that moment — and the text is put where the page's
 * document reads it.
 */
import { defineAction } from "@app/services";
import { INSTRUCTIONS, INSTRUCTIONS_FILE } from "../shared/files";

export default defineAction({
  name: "ai/describe",
  description:
    "Put the application's instructions for an AI agent — how a page works, the recipes, the catalog of what is registered — at ai.instructions, as Markdown",
  uses: ["describe"],
  handler:
    ({ describe }) =>
    ({ store }) => {
      store.set(INSTRUCTIONS, describe()[INSTRUCTIONS_FILE]);
    },
});
