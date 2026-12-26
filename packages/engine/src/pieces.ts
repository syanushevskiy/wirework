/**
 * The COMMON REGISTRATION of an application's pieces
 * (doc/ADR/0029-client-pages-in-pieces.md).
 *
 * A piece is made by a `define…` helper in its own folder and registers
 * nothing. A LIST names the pieces of one owner — every page (`common`) or
 * one page — and is the only place they are named (`definePieces`); what
 * extends a widget is listed under that widget (`extends.table`), as it is
 * filed. `collectPieces` reads every list once, refuses what is wrong with
 * them loudly, and knows each piece's scope; `registerPieces` puts the
 * sorts the engine has registries for into them. A widget's extensions are
 * registered nowhere else: the factory of a widget that reads a point takes
 * them from the collected pieces (`extensionOf(point).byName`).
 */
import {
  ACTION_NAME,
  EXTENSION_POINT_ID,
  KEBAB_NAME,
  piecesOf,
  pointGroup,
  type ActionDefinition,
  type AnyPredicateDefinition,
  type AnyWidgetContract,
  type AnyWidgetDefinition,
  type AppearanceDefinition,
  type CollectedPiece,
  type Piece,
  type Pieces,
  type PieceScope,
} from "@wirework/schema";
import type { ActionRegistry } from "./actions";
import type { AppearanceRegistry } from "./appearances";
import type { ContractRegistry } from "./contracts";
import { RegistrationError } from "./named-registry";
import type { PredicateRegistry } from "./predicates";
import type { WidgetRegistry } from "./registry";

/** The version of the source layout this engine reads (ADR-0029 "The common registration"). */
export const PIECES_LAYOUT = 1;

/** Prefixes that are the library's: no piece of an application starts with one. */
export const RESERVED_PREFIXES: readonly string[] = ["antd", "ag-grid", "table-view", "ww"];

/** A widget of the application's own: its contract and the definition that implements it, registered together. */
export interface WidgetPiece {
  contract: AnyWidgetContract;
  definition: AnyWidgetDefinition;
}

/** An action before it is given its services: which it uses, and how it is made with them. */
interface ActionSpec {
  uses: readonly string[];
  make: (services: Readonly<Record<string, unknown>>) => ActionDefinition;
}

const WIDGETS = piecesOf<WidgetPiece>("widgets");
const ACTION_SPECS = piecesOf<ActionSpec>("actions");
// What `collectPieces` leaves under the same sort: the action itself, made with the services it uses.
const ACTIONS = piecesOf<ActionDefinition>("actions");
const PREDICATES = piecesOf<AnyPredicateDefinition>("predicates");
const APPEARANCES = piecesOf<AppearanceDefinition>("appearances");

/** The sorts the engine has registries for: a page's own things. Every other sort is an extension point's id. */
const OWN_SORTS: readonly string[] = [WIDGETS.sort, ACTIONS.sort, PREDICATES.sort, APPEARANCES.sort];

/** A widget of the application's own. Its name is the definition's type; its description the definition's, else the contract's. */
export const defineWidgetPiece = ({ contract, definition }: WidgetPiece): Piece<WidgetPiece> =>
  WIDGETS.define({
    name: definition.type,
    description: definition.description ?? contract.description ?? "",
    value: { contract, definition },
  });

export const definePredicate = (predicate: AnyPredicateDefinition): Piece<AnyPredicateDefinition> =>
  PREDICATES.define({ name: predicate.name, description: predicate.description, value: predicate });

export const defineAppearance = (appearance: AppearanceDefinition): Piece<AppearanceDefinition> =>
  APPEARANCES.define({ name: appearance.name, description: appearance.description, value: appearance });

export interface ActionPiece<S, K extends keyof S> extends Omit<ActionDefinition, "description" | "handler"> {
  description: string;
  /** The services the action is given — these and no other. */
  uses: readonly K[];
  handler: (services: Pick<S, K>) => ActionDefinition["handler"];
}

/**
 * `defineAction` for an application whose services are `S`: an action says which it `uses` and is given exactly
 * those — `export const defineAction = actionsOf<Services>()`, once, beside the services.
 */
export const actionsOf =
  <S extends object>() =>
  <K extends keyof S & string = never>({ uses, handler, ...action }: ActionPiece<S, K>): Piece<ActionSpec> =>
    ACTION_SPECS.define({
      name: action.name,
      description: action.description,
      value: {
        uses,
        // The one cast: `collectPieces` hands over exactly the services named in `uses`, each checked to be there.
        make: (services) => ({ ...action, handler: handler(services as Pick<S, K>) }),
      },
    });

/** A piece only what one template of the page shows may name. A rule of the source: nothing holds it while a page runs. */
export interface TemplatePiece {
  only: string;
  piece: Piece;
}
export const only = (template: string, piece: Piece): TemplatePiece => ({ only: template, piece });

type Listed = Piece | TemplatePiece;
type ListOwner = { common: true } | { page: string };
/** A listed piece and the widget it is listed under — none for a page's own thing. */
interface Placed {
  listed: Listed;
  group?: string;
}

/** One owner's pieces: `pieces` its own things, `extends.<widget>` what it adds to that widget. */
export interface PieceList {
  owner: ListOwner;
  pieces: readonly Listed[];
  extends: Readonly<Record<string, readonly Listed[]>>;
}

/** The list of a page's pieces (`page: "<its folder>"`) or of everybody's (`common: true`): imports and one list, no logic. */
export const definePieces = ({
  pieces = [],
  extends: extensions = {},
  ...owner
}: ListOwner & { pieces?: readonly Listed[]; extends?: Readonly<Record<string, readonly Listed[]>> }): PieceList => ({
  owner,
  pieces,
  extends: extensions,
});

/** The names an application has declared (`common/names.json`): its namespaces, and the names it may not or need not follow them with. */
export interface PieceNames {
  /** Prefixes a name may start with, beside `common` and every page's id: a business thing several pages serve (`runs`). */
  namespaces: readonly string[];
  /** Names of pieces that were removed: stored data may still say them, so nothing new takes one. */
  retired: readonly string[];
  /** Names older than the rule, kept as they are. */
  legacy: readonly string[];
}

export interface CollectOptions<S extends object> {
  /** What actions may be given, by name. */
  services: S;
  /** The version of the source layout the application follows. */
  layout: typeof PIECES_LAYOUT;
  /** When given, every name is checked against it. */
  names?: PieceNames;
}

const fail = (message: string): never => {
  throw new RegistrationError(message);
};

const isTemplatePiece = (listed: Listed): listed is TemplatePiece => "only" in listed;
const ownerText = (owner: ListOwner): string => ("page" in owner ? `the page "${owner.page}"` : "common");
const startsWithPrefix = (name: string, prefix: string): boolean =>
  name.startsWith(`${prefix}-`) || name.startsWith(`${prefix}/`);

/** What is wrong with a piece's name, if anything: its grammar, a reserved prefix, a retired name, no namespace. */
function nameProblem(piece: Piece, namespaces: readonly string[], names: PieceNames | undefined): string | undefined {
  const grammar = piece.sort === ACTIONS.sort || piece.sort === PREDICATES.sort ? ACTION_NAME : KEBAB_NAME;
  if (!grammar.test(piece.name)) return "is not a valid name for its sort";
  const reserved = RESERVED_PREFIXES.find((prefix) => startsWithPrefix(piece.name, prefix));
  if (reserved !== undefined) return `starts with "${reserved}", a prefix of the library's`;
  if (names === undefined) return undefined;
  if (names.retired.includes(piece.name)) return "is a retired name: stored pages may still say it";
  if (names.legacy.includes(piece.name)) return undefined;
  return namespaces.some((namespace) => startsWithPrefix(piece.name, namespace))
    ? undefined
    : "starts with no namespace: a page's id, `common`, or one the application declared";
}

/** What is wrong with how an extension names a standard item, if anything. */
function standardProblem({ name, replaces, point }: Piece): string | undefined {
  if (point === undefined)
    return replaces === undefined ? undefined : "replaces a standard name, which only an extension may";
  if (replaces !== undefined) {
    return point.standard.includes(replaces)
      ? undefined
      : `replaces "${replaces}", which is no standard name of ${point.id}`;
  }
  return point.standard.includes(name)
    ? `takes the standard name "${name}" of ${point.id}: say \`replaces\``
    : undefined;
}

/** Where a piece is listed against what it is: its own things in `pieces`, an extension under its widget. */
function placeProblem(piece: Piece, group: string | undefined): string | undefined {
  if (group === undefined) {
    if (OWN_SORTS.includes(piece.sort)) return undefined;
    return EXTENSION_POINT_ID.test(piece.sort)
      ? `extends "${pointGroup(piece.sort)}": list it under extends.${pointGroup(piece.sort)}`
      : `is of the sort "${piece.sort}", which is neither the engine's nor an extension point's id`;
  }
  if (piece.point === undefined || piece.point.id !== piece.sort || !EXTENSION_POINT_ID.test(piece.sort)) {
    return `is listed under extends.${group} and is made for no extension point`;
  }
  return pointGroup(piece.sort) === group
    ? undefined
    : `is listed under extends.${group} and extends "${pointGroup(piece.sort)}"`;
}

/** An action made with the services it uses — each of them there. */
function madeAction(piece: Piece, services: Readonly<Record<string, unknown>>): ActionDefinition {
  // The one cast: a piece of the sort `actions` is made by `actionsOf`, above.
  const { uses, make } = piece.value as ActionSpec;
  const missing = uses.find((service) => !(service in services));
  if (missing !== undefined)
    fail(`The action "${piece.name}" uses the service "${missing}", which the application has not`);
  return make(Object.fromEntries(uses.map((service) => [service, services[service]])));
}

/**
 * Every list read once: everybody's and every page's. Loud about what is wrong — a layout this engine does not read,
 * an owner listed twice, a piece in the wrong place, a name that is malformed, reserved, retired, without a namespace
 * or used twice, an action whose service is missing — and silent otherwise.
 */
export function collectPieces<S extends object>(
  lists: readonly PieceList[],
  { services, layout, names }: CollectOptions<S>,
): Pieces {
  if (layout !== PIECES_LAYOUT)
    fail(`This engine reads the pieces layout ${PIECES_LAYOUT}; the application says ${String(layout)}`);
  const owners = lists.map(({ owner }) => ownerText(owner));
  const twice = owners.find((owner, index) => owners.indexOf(owner) !== index);
  if (twice !== undefined) fail(`The pieces of ${twice} are listed twice`);
  const namespaces = [
    "common",
    ...lists.flatMap(({ owner }) => ("page" in owner ? [owner.page] : [])),
    ...(names?.namespaces ?? []),
  ];
  // The one cast: `S` is an object of services by name.
  const given = services as Readonly<Record<string, unknown>>;

  const scopes = new Map<string, PieceScope>();
  const entries = lists.flatMap(({ owner, pieces, extends: extensions }) =>
    [
      ...pieces.map((listed): Placed => ({ listed })),
      ...Object.entries(extensions).flatMap(([group, of]) => of.map((listed): Placed => ({ listed, group }))),
    ].map(({ listed, group }): CollectedPiece => {
      const piece = isTemplatePiece(listed) ? listed.piece : listed;
      const label = `The piece "${piece.name}" of ${ownerText(owner)}`;
      if (isTemplatePiece(listed) && !("page" in owner))
        fail(`${label} is marked for one template: a common piece is every page's`);
      const problem =
        placeProblem(piece, group) ??
        nameProblem(piece, namespaces, names) ??
        standardProblem(piece) ??
        (piece.description.trim() === "" ? "has no description" : undefined);
      if (problem !== undefined) fail(`${label} ${problem}`);
      const key = `${piece.sort} ${piece.name}`;
      if (scopes.has(key)) fail(`${label} is listed twice: a name is one piece's (${piece.sort})`);
      const scope: PieceScope =
        "page" in owner ? { page: owner.page, ...(isTemplatePiece(listed) ? { template: listed.only } : {}) } : owner;
      scopes.set(key, scope);
      return { ...piece, value: piece.sort === ACTIONS.sort ? madeAction(piece, given) : piece.value, scope };
    }),
  );

  return { entries, scopeOf: (sort, name) => scopes.get(`${sort} ${name}`) };
}

/** The registries an application's own pieces go into. */
export interface PieceRegistries {
  contracts: ContractRegistry;
  registry: WidgetRegistry;
  actions: ActionRegistry;
  predicates: PredicateRegistry;
  appearances: AppearanceRegistry;
}

/**
 * The pieces the engine has registries for, registered: widgets with their contracts (a contract the host registered
 * already — a standard kind the widget implements — is left as it is), actions, predicates, appearances.
 */
export function registerPieces(
  { contracts, registry, actions, predicates, appearances }: PieceRegistries,
  pieces: Pieces,
): void {
  for (const { value } of WIDGETS.from(pieces)) {
    if (contracts.get(value.contract.kind) !== value.contract) contracts.register(value.contract);
    registry.register(value.definition);
  }
  for (const { value } of ACTIONS.from(pieces)) actions.register(value);
  for (const { value } of PREDICATES.from(pieces)) predicates.register(value);
  for (const { value } of APPEARANCES.from(pieces)) appearances.register(value);
}
