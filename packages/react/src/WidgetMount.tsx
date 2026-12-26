/**
 * WidgetMount — ONE widget the HOST shows itself, outside any page
 * (doc/ADR/0025-menu.md): the application's menu, a status in its header.
 * The host gives what a page's cell would have got from the view models —
 * the definition, a view model, a store and a bus — and listens on the bus
 * for what the widget emits (`eventFilter(definition, name, { cell })`):
 * NO reactions are bound here, so nothing is written back by itself. The
 * event's source is the page `host` and the mount's `name` as its cell.
 *
 * A view model the widget's schema refuses shows why instead of the widget;
 * a widget that throws shows the error boundary's placeholder.
 * Render-only: logic in useWidgetMount.
 */
import type { ComponentType } from "react";
import type { AnyWidgetDefinition, EventBus, Store, WidgetProps } from "@wirework/schema";
import { useWidgetMount } from "./useWidgetMount";
import { WidgetErrorBoundary, type OnError } from "./WidgetErrorBoundary";

export interface WidgetMountProps {
  definition: AnyWidgetDefinition;
  /** The widget's view model, as a page's template would write it: parsed by the widget's own schema. */
  viewModel: unknown;
  /** Where the widget's ports read. */
  store: Store;
  /** Where the widget's events go. */
  bus: EventBus;
  /** The mount's name: the `cell` of its events' source. */
  name: string;
  /** Told when the widget throws while rendering: a crash is shown in its place AND reported, never swallowed. */
  onError?: OnError | undefined;
}

export function WidgetMount({ definition, viewModel, store, bus, name, onError }: WidgetMountProps) {
  const { parsed, emit, readable } = useWidgetMount(definition, viewModel, store, bus, name);
  // The registry stores framework-agnostic definitions; this adapter renders
  // React components (see ReactWidgetDefinition).
  const Widget = definition.component as ComponentType<WidgetProps>;
  if (parsed.problem !== undefined) {
    return (
      <div className="ww-mount-problem" role="alert" data-testid="widget-mount-problem" data-mount={name}>
        {definition.type}: {parsed.problem}
      </div>
    );
  }
  return (
    <WidgetErrorBoundary widgetType={definition.type} onError={onError}>
      <Widget viewModel={parsed.viewModel} store={readable} emit={emit} />
    </WidgetErrorBoundary>
  );
}
