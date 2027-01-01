/**
 * React binding of the framework-agnostic layout-engine contract: the
 * `renderer` slot is a React component receiving LayoutRendererProps.
 * Engine packages (@wirework/engine-*) build plugins with `defineLayoutEngine`.
 */
import { createElement, type ComponentType, type ReactNode } from "react";
import type { LayoutEngine, NewCellPlace, PageViewModel } from "@wirework/schema";
import type { ResolvedCell } from "@wirework/engine";
import { lazyLayout, type ComponentLoader } from "./lazy";
import { LayoutPlaces, type LayoutPlacesOf } from "./LayoutPlaces";

export interface LayoutRendererProps<T extends PageViewModel = PageViewModel, C = unknown> {
  /** The page template, validated by this engine. */
  template: T;
  /** Every cell, resolved by id (definition, view model or problem). */
  cells: readonly ResolvedCell[];
  cellById: (id: string) => ResolvedCell | undefined;
  /** Edit mode: enable the engine's interactive editing, show chrome. */
  editable: boolean;
  /** Report an engine-specific change (drop, resize, ...). */
  onChange?: ((change: C) => void) | undefined;
  /** Render one cell's content (problem placeholder or widget); the engine places it. */
  renderCell: (cell: ResolvedCell) => ReactNode;
  /** Edit-mode chrome (edit/remove actions) to place per cell; absent outside edit mode. */
  renderChrome?: ((cell: ResolvedCell) => ReactNode) | undefined;
  /** A cell's name as a person reads it — on its handle, its tab —, where the host has one; the cell's id otherwise. */
  titleOf?: ((cellId: string) => string | undefined) | undefined;
  /**
   * A new widget is asked for at a place of the page. Absent where the host adds none, and the engine then offers none:
   * whether a person may add is the host's to know.
   */
  onNewWidget?: ((asked: NewWidgetAsked) => void) | undefined;
}

/** Where a new widget is asked for: the place as the engine takes it back (`appendCell`), and where that is in the window. */
export interface NewWidgetAsked {
  place: NewCellPlace;
  beside: Beside;
  /** What it was asked for with: it gets the keyboard back when no widget is added. */
  opener?: HTMLElement;
}

/** A rectangle of the window something opens beside, in pixels. */
export type Beside = Pick<DOMRectReadOnly, "left" | "top" | "right" | "bottom">;

export type ReactLayoutEngine<T extends PageViewModel = PageViewModel, C = unknown> = LayoutEngine<
  T,
  C,
  ComponentType<LayoutRendererProps<T, C>>
>;

/** The renderer itself, its library in the bundle of whoever imports the engine. */
interface EagerRenderer<T extends PageViewModel, C> {
  renderer: ComponentType<LayoutRendererProps<T, C>>;
  load?: undefined;
}

/**
 * The renderer's code — and with it the library that draws the layout — asked for by the first page that uses the
 * engine (doc/ADR/0018-lazy-widgets.md): `load: () => import("./GridstackView")`, the module's default export being the
 * renderer. Everything else of the engine is there from the start: a page is checked, edited and imported without it.
 */
interface LazyRenderer<T extends PageViewModel, C> {
  load: ComponentLoader<LayoutRendererProps<T, C>>;
  renderer?: undefined;
}

/** All of an engine but what draws it: no library in it. An engine package exports it for a host that says its own `load`. */
export interface LayoutEngineRules<T extends PageViewModel, C> extends Omit<ReactLayoutEngine<T, C>, "renderer"> {
  /** Where the widgets will stand, told from the template alone: shown while the renderer is on its way, so nothing jumps. */
  places?: (template: T) => LayoutPlacesOf;
}

export type LayoutEngineDefinition<T extends PageViewModel, C> = LayoutEngineRules<T, C> &
  (EagerRenderer<T, C> | LazyRenderer<T, C>);

/** An engine as an author writes it, with full type inference: its renderer given as `renderer`, or as `load`. */
export function defineLayoutEngine<T extends PageViewModel, C>(
  definition: LayoutEngineDefinition<T, C>,
): ReactLayoutEngine<T, C> {
  const { load, renderer, places, ...engine } = definition;
  if (load === undefined) return { ...engine, renderer };
  return {
    ...engine,
    renderer: lazyLayout(load, {
      name: engine.name,
      places: ({ template }) => createElement(LayoutPlaces, { places: places?.(template) }),
    }),
  };
}
