/**
 * The page's STRUCTURE as text, as pure functions (doc/ADR/0033-page-structure-as-text.md): the shown layout — its
 * engine, its cells and where each stands — written as JSON, and such a text read back as an edit of the open
 * session. Nothing here writes: what comes back is an `Op`, like every other edit, or the reason there is none.
 *
 * The text is checked for what a person can get wrong in it: it is JSON, the layout's own engine takes it, finds no
 * fault it did not find before and has a place for every word of it, and no cell shows a problem that it did not show
 * before. In a user's OWN view there is one rule more — the cells are the layout's own: a view of one's own rearranges
 * what is there, and never places a widget over a template it was not written for (doc/ADR/0019-security.md, finding 1).
 */
import { isPlainObject, type CellBase, type PageViewModel } from "@wirework/schema";
import {
  cellProblemMessage,
  errorText,
  locateLayoutAt,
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

/**
 * The first word of a text its layout has no place for, by its path (`cells[2].class`): the engine's schema leaves it
 * out, so it would be lost without a word. What a schema ADDS — a default — is no loss.
 */
function droppedKey(said: unknown, taken: unknown, path = ""): string | undefined {
  if (Array.isArray(said)) {
    const kept: unknown[] = Array.isArray(taken) ? taken : [];
    return firstOf(said, (item, index) => droppedKey(item, kept[index], `${path}[${index}]`));
  }
  if (!isPlainObject(said) || !isPlainObject(taken)) return undefined;
  return firstOf(Object.entries(said), ([key, value]) => {
    const at = path === "" ? key : `${path}.${key}`;
    return Object.hasOwn(taken, key) ? droppedKey(value, taken[key], at) : at;
  });
}

function firstOf<T>(items: readonly T[], find: (item: T, index: number) => string | undefined): string | undefined {
  for (const [index, item] of items.entries()) {
    const found = find(item, index);
    if (found !== undefined) return found;
  }
  return undefined;
}

/**
 * What a cell IS: its id, and its widget over its template. The id belongs to it — a role's settings and the template
 * a role was given for the cell are found by it, and under another id they would not be.
 */
const identity = ({ id, widget, model, template }: CellBase): string => JSON.stringify([id, widget, model, template]);

/**
 * The cells a person's own view of the shown layout may hold: those of the page in any view they have — or, inside a
 * container, those of the layout there, as it is for them and as it is without their own changes.
 */
function ownCells({ ctx, shown, plan }: StructureInput): Set<string> {
  const { layoutEngines, page, at } = ctx;
  const layouts: unknown[] =
    at === undefined
      ? Object.values(pageTemplates(shown.viewModels, layersOf(ctx, shown), page) ?? {})
      : [
          locateLayoutAt(layoutEngines, shown.viewModels, layersOf({ ...ctx, target: "base" }, shown), page, at)
            ?.template,
        ];
  if (plan.problem === undefined) layouts.push(plan.template);
  return new Set(layouts.flatMap((raw) => resolveTemplate(layoutEngines, raw).cells ?? []).map(identity));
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
  const dropped = droppedKey(parsed.value, read.template);
  if (dropped !== undefined) return { problem: { kind: "unknown-key", key: dropped } };

  if (ctx.target === "user") {
    const own = ownCells(input);
    const foreign = read.cells.find((cell) => !own.has(identity(cell)));
    if (foreign !== undefined) return { problem: { kind: "foreign-cell", cell: foreign.id } };
  }

  const kept = new Set(read.cells.map((cell) => cell.id));
  const gone = plan.cells.map((cell) => cell.key).filter((id) => !kept.has(id));
  const op = replaceLayoutOp(ctx, read.template, gone);
  // The page as it would be: a cell that is broken today may stay so, and no other may become it.
  const next = resolvePage({ ...plannedInput(ctx, op(shown)), registry, layoutEngines, ...checks });
  if (next.problem !== undefined) return { problem: { kind: "invalid-layout", detail: next.problem } };
  // What the engine finds fault with — a tab without a cell, a cell without a place — is refused as Import refuses it.
  const fault = next.warnings.find((warning) => !plan.warnings.includes(warning));
  if (fault !== undefined) return { problem: { kind: "invalid-layout", detail: fault } };
  const known = problemsOf(plan, ctx);
  const broken = problemsOf(next, ctx).find(
    ({ cell, detail }) => !known.some((was) => was.cell === cell && was.detail === detail),
  );
  if (broken !== undefined) return { problem: { kind: "broken-cell", ...broken } };
  return { op, same: structureText(read.template) === structureText(plan.template) };
}
