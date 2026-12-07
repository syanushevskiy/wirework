/**
 * ALL widget-builder logic lives here (guidelines: render-only components):
 * a widget-type selection on top of the shared widget form. "Add" hands the
 * collected bindings and settings to the host, which writes them into the
 * view models (doc/ADR/0001-widget-io.md, doc/ADR/0002-widget-events.md).
 */
import { useCallback, useMemo, useState } from "react";
import type { AnyWidgetDefinition, Store, WidgetBindings } from "@wirework/schema";
import {
  boundPaths,
  suggestedInputPaths,
  type ActionRegistry,
  type ContractRegistry,
  type AppearanceRegistry,
  type PredicateRegistry,
  type WidgetRegistry,
} from "@wirework/engine";
import type { AddLock } from "./locks";
import type { WidgetSettings } from "./form-drafts";
import { useWidgetForm } from "./use-widget-form";
import { useWidgetSearch, type TitleOf } from "./use-widget-palette";

export interface WidgetGroup {
  /** Contract kind, or "other" for widgets implementing none. */
  kind: string;
  label: string;
  widgets: { type: string; description?: string | undefined; definition: AnyWidgetDefinition }[];
}

export interface WidgetBuilderInput {
  registry: WidgetRegistry;
  contracts: ContractRegistry;
  store: Store;
  actions: ActionRegistry;
  /** The checks a condition may pick; the standard ones alone when absent. */
  predicates?: PredicateRegistry | undefined;
  /** The animations a conditional widget may pick; the standard ones alone when absent. */
  appearances?: AppearanceRegistry | undefined;
  /** The page widgets are added to: the first segment of every generated path. */
  page: string;
  onAdd: (widgetType: string, bindings: WidgetBindings, settings: WidgetSettings) => void;
  /** Why the HOST is not accepting a widget right now; undefined when it is. */
  addLock?: AddLock | undefined;
  /** A widget's name as a person reads it — the UI's words; the search matches it too. The type by default. */
  titleOf?: TitleOf | undefined;
}

export function useWidgetBuilder({
  registry,
  contracts,
  store,
  actions,
  predicates,
  appearances,
  page,
  onAdd,
  addLock,
  titleOf,
}: WidgetBuilderInput) {
  const [widgetType, setWidgetType] = useState<string>("");
  /** Registered widgets grouped by the contract kind they implement. */
  const widgetGroups = useMemo<WidgetGroup[]>(() => {
    const byKind = new Map<string, WidgetGroup["widgets"]>();
    for (const type of registry.keys()) {
      const definition = registry.get(type);
      if (!definition) continue;
      const kind = definition.kind ?? "other";
      byKind.set(kind, [...(byKind.get(kind) ?? []), { type, description: definition.description, definition }]);
    }
    // Contract kinds first (registration order); widgets of no contract last.
    const entries = [...byKind.entries()].sort(([a], [b]) => Number(a === "other") - Number(b === "other"));
    return entries.map(([kind, widgets]) => ({
      kind,
      label:
        kind === "other" ? "other widgets" : `${kind} — ${contracts.get(kind)?.description ?? "app-defined contract"}`,
      widgets,
    }));
  }, [registry, contracts]);
  const definition = widgetType ? registry.get(widgetType) : undefined;
  const form = useWidgetForm({ definition, store, actions, predicates, appearances });
  // The stable functions of the form and the search, so the callbacks below
  // depend on what they use — not on objects rebuilt every render.
  const { reset: resetForm, collect, valid } = form;
  /** The palette's search and "Show widgets" state lives HERE: adding a widget starts it over. */
  const search = useWidgetSearch(widgetGroups, titleOf);
  const { picked, clear } = search;

  /**
   * Choosing a widget fills its input ports with GENERATED paths —
   * `<page>.<widget name>.<port>`, numbered from the second instance on
   * (`builder.refresher.schedule`, then `builder.refresher2.schedule`) —
   * so nobody types the same structure again and again. They are defaults:
   * the user changes any of them, e.g. to read existing data. What is taken
   * is read from the view models at this moment, so a removed widget frees
   * its name.
   */
  const selectWidget = useCallback(
    (type: string) => {
      picked();
      // Picked again — the same widget too — the form starts over: a removed widget may have freed a name, and
      // the suggested paths are worked out anew.
      setWidgetType(type);
      const chosen = registry.get(type);
      resetForm(
        chosen ? suggestedInputPaths(page, chosen, boundPaths(store.get<{ widgets?: unknown }>("viewModels"))) : {},
      );
    },
    [resetForm, picked, registry, store, page],
  );

  /**
   * After an add everything starts over: no widget chosen, an empty form, an
   * EMPTY search, the list closed. Gated HERE, not only on the button: a host
   * that renders its own control gets the same refusal. Says whether it added —
   * a confirmation follows only a widget that went in.
   */
  const add = useCallback((): boolean => {
    if (!definition || !valid || addLock !== undefined) return false;
    const { bindings, settings } = collect();
    onAdd(definition.type, bindings, settings);
    setWidgetType("");
    resetForm();
    clear();
    return true;
  }, [definition, valid, collect, resetForm, clear, onAdd, addLock]);

  return {
    widgetGroups,
    widgetType,
    selectWidget,
    form,
    search,
    /** The form holds everything a widget needs. */
    canAdd: valid,
    /** Why the host is not accepting one, for the UI to say; undefined when it is. */
    addLock,
    /** …and the host is accepting one: the single answer a control needs. */
    addDisabled: !valid || addLock !== undefined,
    add,
  };
}
