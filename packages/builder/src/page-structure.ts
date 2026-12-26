/**
 * The page's STRUCTURE as text, as pure functions (doc/ADR/0033-page-structure-as-text.md): the shown layout — its
 * engine, its cells and where each stands — written as JSON, and such a text read back as an edit of the open
 * session. Nothing here writes: what comes back is an `Op`, like every other edit, or the reason there is none.
 *
 * The text is checked for what a person can get wrong in it: it is JSON, the layout's own engine takes it, and no
 * cell shows a problem that it did not show before. In a user's OWN view there is one rule more — the cells are the
 * page's: a view of one's own rearranges what the page has, and never places a widget over a template it was not
 * written for (doc/ADR/0019-security.md, finding 1).
 */
import type { CellBase, PageViewModel } from "@wirework/schema";
import {
  cellProblemMessage,
  cellsWithin,
  errorText,
  pageTemplates,
  resolvePage,
  resolveTemplate,
  type ResolveInput,
  type ResolvedPage,
} from "@wirework/engine";
import type { StructureProblem } from "./locks";
import { layersOf, plannedInput, replaceLayoutOp, type EditContext, type Op } from "./page-edits";
import type { EditableTrees } from "./use-commit";

/** A layout as the text a person reads and edits. */
export const structureText = (template: PageViewModel): string => JSON.stringify(template, null, 2);

/** What a text is: the edit it makes — `same` when it says what the layout already is — or why it is none. */
export type StructureReading = { op: Op; same: boolean; problem?: undefined } | { problem: StructureProblem };

export interface StructureInput {
  /** What every op of the session is made from. */
  ctx: EditContext;
  /** The trees as the session shows them: what the text is an edit of. */
  shown: EditableTrees;
  /** The shown layout, resolved. */
  plan: ResolvedPage;
  /** What a cell is checked against — the registries the plan was made with. */
  checks: Pick<ResolveInput, "actions" | "predicates" | "appearances" | "migrations">;
}

function parse(text: string): { value: unknown } | { problem: StructureProblem } {
  try {
    return { value: JSON.parse(text) };
  } catch (error) {
    return { problem: { kind: "not-json", detail: errorText(error) } };
  }
}

/** What a cell shows, whatever it is called and wherever it stands: its widget over its template. */
const shows = ({ widget, model, template }: CellBase): string => JSON.stringify([widget, model, template]);

/** Everything the page's cells show — in any view the person has, down into the containers. */
function shownByPage({ ctx, shown, plan }: StructureInput): Set<string> {
  const { registry, layoutEngines, page } = ctx;
  const views = Object.values(pageTemplates(shown.viewModels, layersOf(ctx, shown), page) ?? {});
  const here = plan.problem === undefined ? [plan.template] : [];
  return new Set(
    [...views, ...here].flatMap((raw) => cellsWithin(registry, layoutEngines, shown.viewModels, raw)).map(shows),
  );
}

/** The problems a plan's cells show, each with its cell. */
const problemsOf = (plan: ResolvedPage, { registry }: EditContext): { cell: string; detail: string }[] =>
  plan.problem !== undefined
    ? []
    : plan.cells.flatMap((cell) =>
        cell.problem === undefined ? [] : [{ cell: cell.key, detail: cellProblemMessage(cell.problem, registry) }],
      );

export function readStructure(text: string, input: StructureInput): StructureReading {
  const { ctx, shown, plan, checks } = input;
  const { registry, layoutEngines } = ctx;
  const parsed = parse(text);
  if ("problem" in parsed) return parsed;
  const read = resolveTemplate(layoutEngines, parsed.value);
  if (read.problem !== undefined) return { problem: { kind: "invalid-layout", detail: read.problem } };
  if (plan.problem !== undefined) return { problem: { kind: "invalid-layout", detail: plan.problem } };
  if (read.engine.name !== plan.engine) return { problem: { kind: "other-engine", engine: plan.engine } };

  if (ctx.target === "user") {
    const own = shownByPage(input);
    const foreign = read.cells.find((cell) => !own.has(shows(cell)));
    if (foreign !== undefined) return { problem: { kind: "foreign-cell", cell: foreign.id } };
  }

  const kept = new Set(read.cells.map((cell) => cell.id));
  const gone = plan.cells.map((cell) => cell.key).filter((id) => !kept.has(id));
  const op = replaceLayoutOp(ctx, read.template, gone);
  // The page as it would be: a cell that is broken today may stay so, and no other may become it.
  const next = resolvePage({ ...plannedInput(ctx, op(shown)), registry, layoutEngines, ...checks });
  if (next.problem !== undefined) return { problem: { kind: "invalid-layout", detail: next.problem } };
  const known = problemsOf(plan, ctx);
  const broken = problemsOf(next, ctx).find(
    ({ cell, detail }) => !known.some((was) => was.cell === cell && was.detail === detail),
  );
  if (broken !== undefined) return { problem: { kind: "broken-cell", ...broken } };
  return { op, same: structureText(read.template) === structureText(plan.template) };
}
