/**
 * A RECIPE — how one common change to a widget is made in a page's JSON
 * (doc/ADR/0032-ai-instructions.md): "let rows be selected", "add a button
 * to every row". It is written by whoever owns the widget's contract, beside
 * the contract, and its example is DATA a test holds against that contract —
 * so a recipe cannot name a setting the widget does not have.
 *
 * A recipe is for a page AUTHOR, a person or an AI agent: it says what to
 * write, never how the widget does it.
 */
import { KEBAB_NAME } from "./names";

export interface Recipe {
  /** Kebab-case, unique among an application's recipes. */
  id: string;
  /** What the author wants, as they would say it: "Let rows be selected with checkboxes". */
  title: string;
  /** The widget KINDS the recipe is for ("table", "infinite-table"). */
  kinds: readonly string[];
  /** What to do, in order — plain sentences. */
  steps: readonly string[];
  /** A widget template (bindings and settings) that does it: only the keys the recipe is about. */
  example: Record<string, unknown>;
}

/** A recipe, checked to be one: a mistake in its name fails where it is written. */
export function defineRecipe(recipe: Recipe): Recipe {
  if (!KEBAB_NAME.test(recipe.id)) throw new Error(`A recipe's id is kebab-case: "${recipe.id}"`);
  if (recipe.kinds.length === 0 || recipe.steps.length === 0) {
    throw new Error(`The recipe "${recipe.id}" names no widget kind, or says nothing to do`);
  }
  return recipe;
}
