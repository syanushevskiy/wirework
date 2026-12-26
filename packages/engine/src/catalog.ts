/**
 * The CATALOG — what an application's registries hold, as plain data
 * (doc/ADR/0032-ai-instructions.md): every widget with its ports, events and
 * settings, every action, predicate, appearance and layout engine, and the
 * names every extension point takes. It is READ from the registries, never
 * written by hand, so it cannot say something the application does not do:
 * a description is the one its author gave the thing itself.
 *
 * Pure, and data only: nothing of a component or a handler is in it, so it
 * is the same in a browser, in a script at build time and behind a server —
 * the one source the instructions for a page author and every tool that
 * answers questions about the application are made from.
 */
import {
  settingFields,
  type AnyLayoutEngine,
  type AnyWidgetDefinition,
  type CellBase,
  type ExtensionPoint,
  type Pieces,
  type PieceScope,
  type SettingField,
  type Validator,
  type WidgetEvents,
} from "@wirework/schema";
import type { ActionRegistry } from "./actions";
import type { AppearanceRegistry } from "./appearances";
import { errorText } from "./messages";
import type { LayoutEngineRegistry } from "./layout-engines";
import type { PredicateRegistry } from "./predicates";
import type { WidgetRegistry } from "./registry";

/** What a catalog is read from: the registries of a booted application, and what it registered by name for its widgets. */
export interface CatalogInput {
  registry: WidgetRegistry;
  layoutEngines: LayoutEngineRegistry;
  actions: ActionRegistry;
  predicates: PredicateRegistry;
  appearances: AppearanceRegistry;
  /** The extension points the application's widgets read — a table's cells, its tools, its row actions. */
  extensionPoints?: readonly ExtensionPoint[];
  /** The application's collected pieces: the names registered at those points beside the standard ones. */
  pieces?: Pieces;
}

/** A setting of a widget, or a parameter of an action: what a page's JSON may say under its name. */
export type CatalogField = Pick<
  SettingField,
  "name" | "kind" | "required" | "description" | "options" | "defaultValue"
> & {
  /** A list of named entries (`items`: a tabs widget's tabs): what an entry holds beside its `key` and `label`. */
  itemFields?: string[];
};

export interface CatalogPort {
  name: string;
  /** Whether the page must bind it to a store path. */
  required: boolean;
  description?: string;
}

export interface CatalogEvent {
  name: string;
  description?: string;
  /** The fields of the event's payload: what a reaction's `from` may name. */
  payload: string[];
  /** The payload's main field: what the event's own write-back writes (a `set` without `from` writes the whole payload). */
  primary?: string;
  /** The input port the event writes back by itself when that port is bound. */
  writesBack?: string;
  /** Whether the page must react to it. */
  required: boolean;
}

export interface CatalogWidget {
  /** What a cell says in `widget`. */
  type: string;
  kind?: string;
  description?: string;
  /** The settings that hold a layout inside the widget (a card's `content`). */
  contains: string[];
  inputs: CatalogPort[];
  events: CatalogEvent[];
  settings: CatalogField[];
  /** A view-model template that works: the widget's own preview. */
  example?: Record<string, unknown>;
  /** The one page it is for, when it is a page's own; absent for a widget every page may show. */
  scope?: string;
}

export interface CatalogAction {
  /** What a reaction says in `call`. */
  name: string;
  description?: string;
  /** What the reaction's `with` may hold. */
  params: CatalogField[];
  /** The one page it is for, when it is a page's own; absent for an action every page may call. */
  scope?: string;
}

export interface CatalogPredicate {
  /** What a condition says in `is`. */
  name: string;
  description: string;
  /** How a test reads: "<path> <phrase> <to>". */
  phrase: string;
  /** Whether the test takes a `to`. */
  takesValue: boolean;
}

export interface CatalogLayoutEngine {
  /** What a layout says in `engine`. */
  name: string;
  /** A layout of this engine holding one cell — its own shape, made by the engine itself. */
  example?: unknown;
}

export interface CatalogExtensionName {
  name: string;
  description?: string;
  /** The one page it is for, when it is a page's own; absent for a standard name and for one every page may use. */
  scope?: string;
}

export interface CatalogExtension {
  /** `<widget>/<point>`: "table/row-actions". */
  id: string;
  description: string;
  /** The widget kinds that take names of this point. */
  acceptedBy: string[];
  names: CatalogExtensionName[];
}

export interface Catalog {
  widgets: CatalogWidget[];
  layoutEngines: CatalogLayoutEngine[];
  actions: CatalogAction[];
  predicates: CatalogPredicate[];
  appearances: { name: string; description: string }[];
  extensions: CatalogExtension[];
}

const field = ({
  name,
  kind,
  required,
  description,
  options,
  defaultValue,
  itemFields,
}: SettingField): CatalogField => ({
  name,
  kind,
  required,
  ...(description === undefined ? {} : { description }),
  ...(options === undefined ? {} : { options }),
  ...(defaultValue === undefined ? {} : { defaultValue }),
  ...(itemFields === undefined ? {} : { itemFields: itemFields.map((entry) => entry.name) }),
});

/** Every setting a validator's object has — the ones a form shows and the ones only JSON says. */
const fieldsOf = (validator: Validator<unknown> | undefined): CatalogField[] =>
  validator === undefined ? [] : settingFields(validator, { json: true }).map(field);

function widget(definition: AnyWidgetDefinition): CatalogWidget {
  const { type, kind, description, contains, io, events, viewModel, preview } = definition;
  return {
    type,
    ...(kind === undefined ? {} : { kind }),
    ...(description === undefined ? {} : { description }),
    contains: [...(contains ?? [])],
    inputs: Object.entries(io.inputs).map(([name, port]) => ({
      name,
      required: port.required !== false,
      ...(port.description === undefined ? {} : { description: port.description }),
    })),
    // The one cast: a definition in a registry has its events' types erased; they are events all the same.
    events: Object.entries(events as WidgetEvents).map(([name, event]) => ({
      name,
      ...(event.description === undefined ? {} : { description: event.description }),
      payload: fieldsOf(event.payload).map((entry) => entry.name),
      ...(event.primary === undefined ? {} : { primary: event.primary }),
      ...(event.writesBack === undefined ? {} : { writesBack: event.writesBack }),
      required: event.required === true,
    })),
    settings: fieldsOf(viewModel),
    ...(preview?.viewModel === undefined ? {} : { example: preview.viewModel }),
  };
}

/** The cell an engine's example holds: placeholders, never a widget this application may not have. */
const EXAMPLE_CELL: CellBase = {
  id: "example",
  widget: "<a widget type>",
  model: "widgets.<page>.example",
  template: "default",
};

/** A layout engine with a layout of its own making: one cell appended to its empty one — a plugin that fails has none. */
function layoutEngine(engine: AnyLayoutEngine): CatalogLayoutEngine {
  try {
    return { name: engine.name, example: engine.appendCell(engine.empty(), EXAMPLE_CELL) };
  } catch (error) {
    return { name: engine.name, example: `(no example: ${errorText(error)})` };
  }
}

/** The one page a piece is for — said only of what is a page's own: everybody's needs no mark. */
const pageScope = (scope: PieceScope | undefined): { scope?: string } =>
  scope !== undefined && "page" in scope ? { scope: `the page "${scope.page}"` } : {};

/** The sorts the engine files an application's actions and widgets under (pieces.ts). */
const ACTIONS = "actions";
const WIDGETS = "widgets";

/** A point's names in the order they are offered: the standard ones as the point lists them, then the application's as it registered them. */
function extension(point: ExtensionPoint, pieces: Pieces | undefined): CatalogExtension {
  const registered = (pieces?.entries ?? []).filter((piece) => piece.point?.id === point.id);
  return {
    id: point.id,
    description: point.description,
    acceptedBy: [...point.acceptedBy],
    names: [
      // A piece under a standard name stands in its place: listed once, as the application's.
      ...point.standard
        .filter((name) => !registered.some((piece) => (piece.replaces ?? piece.name) === name))
        .map((name) => ({ name })),
      ...registered.map((piece) => ({
        name: piece.replaces ?? piece.name,
        description: piece.description,
        ...pageScope(piece.scope),
      })),
    ],
  };
}

/** By code unit, never by a locale: the files written from the catalog are compared to the byte on any machine. */
const byText = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);
const byName = <T extends { name: string }>(a: T, b: T): number => byText(a.name, b.name);

/**
 * The catalog of an application, read from its registries. What a registry holds is sorted by name — the same
 * registries give the same text, whatever order they were filled in; the extension points stand in the order the
 * application lists them.
 */
export function describeCatalog(input: CatalogInput): Catalog {
  return {
    widgets: input.registry
      .list()
      .map(widget)
      // A widget piece's name is its type (pieces.ts).
      .map((described) => ({ ...described, ...pageScope(input.pieces?.scopeOf(WIDGETS, described.type)) }))
      .sort((a, b) => byText(a.type, b.type)),
    layoutEngines: input.layoutEngines.list().map(layoutEngine).sort(byName),
    actions: input.actions
      .list()
      .map(({ name, description, params }) => ({
        name,
        ...(description === undefined ? {} : { description }),
        params: fieldsOf(params),
        ...pageScope(input.pieces?.scopeOf(ACTIONS, name)),
      }))
      .sort(byName),
    predicates: input.predicates
      .list()
      .map(({ name, description, phrase, argument }) => ({
        name,
        description,
        phrase,
        takesValue: argument !== undefined,
      }))
      .sort(byName),
    appearances: input.appearances
      .list()
      .map(({ name, description }) => ({ name, description }))
      .sort(byName),
    extensions: (input.extensionPoints ?? []).map((point) => extension(point, input.pieces)),
  };
}
