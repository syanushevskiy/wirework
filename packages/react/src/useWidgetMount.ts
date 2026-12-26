/**
 * ALL WidgetMount logic lives here (guidelines: render-only components): the
 * host's view model parsed by the widget's own schema, a validating `emit`
 * that stamps the mount as the event's source, and the store as a widget
 * may read it.
 */
import { useMemo } from "react";
import type { AnyWidgetDefinition, EventBus, Store } from "@wirework/schema";
import { createEmitter, errorText, readableStore } from "@wirework/engine";

/** The page a mounted widget's events say they come from: no page of the view models — the host itself. */
export const HOST_PAGE = "host";

export type MountParse = { viewModel: unknown; problem?: undefined } | { problem: string };

export function useWidgetMount(
  definition: AnyWidgetDefinition,
  viewModel: unknown,
  store: Store,
  bus: EventBus,
  name: string,
) {
  // By value: a host writes its view model inline, a new object every render.
  const viewModelKey = JSON.stringify(viewModel);
  const parsed = useMemo<MountParse>(() => {
    try {
      return { viewModel: definition.viewModel.parse(JSON.parse(viewModelKey)) };
    } catch (error) {
      return { problem: errorText(error) };
    }
  }, [definition, viewModelKey]);
  const emit = useMemo(() => createEmitter(bus, definition, { page: HOST_PAGE, cell: name }), [bus, definition, name]);
  const readable = useMemo(() => readableStore(store), [store]);
  return { parsed, emit, readable };
}
