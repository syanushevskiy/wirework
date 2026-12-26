/**
 * WidgetMount — one widget the host shows itself, outside any page: it reads
 * the store the host gave, its events reach the host's bus stamped with the
 * mount's name, a view model its schema refuses is said in its place, and a
 * widget that throws is caught.
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createEventBus } from "@wirework/events";
import { createStore } from "@wirework/store";
import { announcer, crasher, echo } from "./fixtures";
import { HOST_PAGE } from "../useWidgetMount";
import { WidgetMount } from "../WidgetMount";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("WidgetMount", () => {
  it("shows the widget reading the host's store, and follows it", () => {
    const store = createStore({ shell: { page: "runs" } });
    render(
      <WidgetMount
        definition={echo}
        viewModel={{ inputs: { value: "shell.page" } }}
        store={store}
        bus={createEventBus()}
        name="menu"
      />,
    );
    expect(screen.getByTestId("echo").textContent).toBe("runs");
    act(() => store.set("shell.page", "settings"));
    expect(screen.getByTestId("echo").textContent).toBe("settings");
  });

  it("sends the widget's events to the host's bus, from the page `host` and the mount's name", () => {
    const bus = createEventBus();
    const heard = vi.fn();
    bus.subscribe({ widget: "announcer", name: "load" }, heard);
    render(
      <WidgetMount definition={announcer} viewModel={{ inputs: {} }} store={createStore()} bus={bus} name="status" />,
    );
    act(() => vi.runAllTimers());
    expect(heard).toHaveBeenCalledTimes(1);
    expect(heard.mock.calls[0]?.[0]).toMatchObject({ source: { page: HOST_PAGE, cell: "status" }, payload: {} });
  });

  it("says why instead of the widget when its schema refuses the view model", () => {
    render(
      <WidgetMount
        definition={echo}
        viewModel={{ inputs: { value: 42 } }}
        store={createStore()}
        bus={createEventBus()}
        name="menu"
      />,
    );
    expect(screen.queryByTestId("echo")).toBeNull();
    expect(screen.getByRole("alert").textContent).toContain("echo:");
  });

  it("catches a widget that throws", () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    const reported = vi.fn();
    render(
      <WidgetMount
        definition={crasher}
        viewModel={{ inputs: {}, crash: true }}
        store={createStore()}
        bus={createEventBus()}
        name="menu"
        onError={reported}
      />,
    );
    expect(screen.queryByTestId("crasher")).toBeNull();
    expect(screen.getByTestId("widget-error")).toBeTruthy();
    // Shown in its place AND reported to the host.
    expect(reported).toHaveBeenCalledTimes(1);
    expect(reported.mock.calls[0]?.[0]).toMatchObject({ message: "the widget is broken" });
    vi.restoreAllMocks();
  });
});
