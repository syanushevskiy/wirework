/**
 * Lazy widgets (doc/ADR/0018-lazy-widgets.md): a component's code is asked
 * for once, by the page that shows it; the cell says it is loading and
 * shows a placeholder meanwhile; code that does not arrive is that cell's
 * problem, reported to the host, and can be asked for again; a widget a
 * condition hides is not asked for until it shows; a lazy renderer and the
 * widgets under it are asked for together.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { z } from "zod";
import {
  NO_EVENTS,
  pageViewModelSchema,
  widgetBindingsSchema,
  type AnyLayoutEngine,
  type AnyWidgetDefinition,
  type PageViewModel,
  type WidgetProps,
} from "@wirework/schema";
import { createLayoutEngines, layoutEngineProblems } from "@wirework/engine";
import { createEventBus } from "@wirework/events";
import { createStore } from "@wirework/store";
import { defineLayoutEngine, type LayoutRendererProps } from "../layout";
import type { LayoutPlacesOf } from "../LayoutPlaces";
import { lazyComponent, loadingOf } from "../lazy";
import { NestedLayout } from "../NestedLayout";
import { PageView, type PageViewProps } from "../PageView";
import { preloadPage } from "../usePreload";
import { WidgetPreview } from "../WidgetPreview";
import { cell, echo, layoutEngines, listEngine, registryWith, viewModels, type ListTemplate } from "./fixtures";

function Heavy() {
  return <span data-testid="heavy">here</span>;
}

/** A loader a test answers by hand: every call is counted, and settled when the test says. */
function loader<P>(component: ComponentType<P>) {
  const calls: { resolve: () => void; reject: (error: Error) => void }[] = [];
  const load = vi.fn(
    () =>
      new Promise<{ default: ComponentType<P> }>((resolve, reject) => {
        calls.push({ resolve: () => resolve({ default: component }), reject });
      }),
  );
  const settle = (answer: (call: (typeof calls)[number]) => void) =>
    act(async () => {
      const last = calls.at(-1);
      if (last === undefined) throw new Error("the code was never asked for");
      answer(last);
    });
  return {
    load,
    arrive: () => settle((call) => call.resolve()),
    fail: () => settle((call) => call.reject(new Error("offline"))),
  };
}

const heavy = (load: () => Promise<{ default: ComponentType<WidgetProps> }>): AnyWidgetDefinition => ({
  type: "heavy",
  io: { inputs: {} },
  events: NO_EVENTS,
  viewModel: widgetBindingsSchema({ inputs: {} }, NO_EVENTS),
  component: lazyComponent(load, { name: "heavy" }),
});

const heavyCell = (id: string) => cell({ id, widget: "heavy", model: "widgets.heavy" });
const models = (cells = [heavyCell("h1")], heavyTemplate: Record<string, unknown> = {}) =>
  viewModels(cells, { heavy: { default: heavyTemplate }, echo: { default: { inputs: { value: "demo.text" } } } });

function renderPage(definition: AnyWidgetDefinition, props: Partial<PageViewProps> = {}) {
  const store = createStore({ demo: { text: "hello" } });
  render(
    <PageView
      page="demo"
      viewModels={models()}
      registry={registryWith(echo, definition)}
      layoutEngines={layoutEngines()}
      store={store}
      bus={createEventBus()}
      {...props}
    />,
  );
  return { store };
}

beforeEach(() => vi.spyOn(console, "error").mockImplementation(() => undefined));
afterEach(() => vi.restoreAllMocks());

describe("a lazy widget", () => {
  it("shows a placeholder in a cell that says it is loading, then the widget", async () => {
    const { load, arrive } = loader<WidgetProps>(Heavy);
    renderPage(heavy(load));
    const shown = screen.getByTestId("cell");
    expect(shown.getAttribute("data-loading")).toBe("true");
    expect(screen.getByTestId("cell-loading").getAttribute("aria-busy")).toBe("true");
    expect(screen.queryByTestId("heavy")).toBeNull();

    await arrive();
    expect(screen.getByTestId("heavy").textContent).toBe("here");
    expect(screen.queryByTestId("cell-loading")).toBeNull();
    expect(shown.hasAttribute("data-loading")).toBe(false);
  });

  it("says in its placeholder what it was given to say while its code is on the way", async () => {
    const { load, arrive } = loader<object>(Heavy);
    const List = lazyComponent(load, { name: "list", waiting: "Loading…" });
    render(<List />);
    expect(screen.getByRole("status", { name: "Loading list" }).textContent).toBe("Loading…");
    await arrive();
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(screen.getByTestId("heavy")).toBeTruthy();
  });

  it("asks for its code once, however many cells show it", async () => {
    const { load, arrive } = loader<WidgetProps>(Heavy);
    renderPage(heavy(load), { viewModels: models([heavyCell("h1"), heavyCell("h2"), cell()]) });
    expect(load).toHaveBeenCalledTimes(1);
    // The widget beside it is not held up.
    expect(screen.getByTestId("echo").textContent).toBe("hello");
    await arrive();
    expect(screen.getAllByTestId("heavy")).toHaveLength(2);
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("makes code that does not arrive that cell's problem, tells the host, and asks again on request", async () => {
    const { load, arrive, fail } = loader<WidgetProps>(Heavy);
    const onError = vi.fn();
    renderPage(heavy(load), { viewModels: models([heavyCell("h1"), cell()]), onError });
    await fail();
    const problem = screen.getByTestId("widget-error");
    expect(problem.getAttribute("data-problem")).toBe("load-failed");
    expect(problem.textContent).toContain('"heavy" could not be loaded: offline');
    expect(screen.getByTestId("echo").textContent).toBe("hello");
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ in: "widget", cell: "h1", widget: "heavy" });

    fireEvent.click(screen.getByTestId("widget-load-again"));
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("cell-loading")).toBeTruthy();
    await arrive();
    expect(screen.getByTestId("heavy")).toBeTruthy();
    expect(screen.queryByTestId("widget-error")).toBeNull();
  });

  it("is asked for again when the page is opened again, and what failed before is no news to the host", async () => {
    const { load, arrive, fail } = loader<WidgetProps>(Heavy);
    const onError = vi.fn();
    const definition = heavy(load);
    renderPage(definition, { onError });
    await fail();
    expect(onError).toHaveBeenCalledTimes(1);
    cleanup();
    renderPage(definition, { onError });
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("widget-error")).toBeNull();
    await arrive();
    expect(screen.getByTestId("heavy")).toBeTruthy();
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("regression: is not asked for again by a preview, which is mounted anew with every letter typed beside it", async () => {
    const { load, fail } = loader<WidgetProps>(Heavy);
    const onError = vi.fn();
    const definition = heavy(load);
    renderPage(definition, { onError });
    await fail();
    const { rerender } = render(<WidgetPreview key="d" definition={definition} />);
    rerender(<WidgetPreview key="de" definition={definition} />);
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getAllByTestId("widget-error")).toHaveLength(2);
    expect(onError).toHaveBeenCalledTimes(1);
  });

  it("is asked for by a preview that is the first to show it", async () => {
    const { load, arrive } = loader<WidgetProps>(Heavy);
    render(<WidgetPreview definition={heavy(load)} />);
    await arrive();
    expect(screen.getByTestId("heavy")).toBeTruthy();
  });

  it("is not asked for while a condition hides it, and is when it shows", async () => {
    const { load, arrive } = loader<WidgetProps>(Heavy);
    const hidden = { when: [{ path: "demo.open", is: "empty", not: true }] };
    const { store } = renderPage(heavy(load), { viewModels: models([heavyCell("h1")], hidden) });
    expect(screen.getByTestId("cell").getAttribute("data-when")).toBe("false");
    expect(load).not.toHaveBeenCalled();

    act(() => store.set("demo.open", "yes"));
    expect(load).toHaveBeenCalledTimes(1);
    await arrive();
    expect(screen.getByTestId("heavy")).toBeTruthy();
  });

  it("fails like a rejected import when the module has nothing to render", async () => {
    const component = lazyComponent<object>(() => Promise.resolve({} as { default: ComponentType<object> }), {
      name: "empty",
    });
    render(
      <>
        {[component].map((Lazy) => (
          <Lazy key="one" />
        ))}
      </>,
    );
    await act(async () => undefined);
    expect(screen.getByTestId("widget-error").textContent).toContain("the module has no default export to render");
  });
});

describe("a page's code, asked for at once", () => {
  it("asks for a lazy renderer and the lazy widgets under it together", async () => {
    const widget = loader<WidgetProps>(Heavy);
    const renderer = loader<LayoutRendererProps>(listEngine.renderer as ComponentType<LayoutRendererProps>);
    const engines = createLayoutEngines();
    engines.register({ ...listEngine, renderer: lazyComponent(renderer.load, { name: "list" }) });
    renderPage(heavy(widget.load), { layoutEngines: engines });
    // The widget cannot have mounted — its renderer is not there — and its code is on the way all the same.
    expect(screen.queryByTestId("cell")).toBeNull();
    expect(renderer.load).toHaveBeenCalledTimes(1);
    expect(widget.load).toHaveBeenCalledTimes(1);

    await renderer.arrive();
    await widget.arrive();
    expect(screen.getByTestId("heavy")).toBeTruthy();
  });

  it("can be asked for before the page opens, for a host's router", () => {
    const { load } = loader<WidgetProps>(Heavy);
    const definition = heavy(load);
    const input = { page: "demo", viewModels: models(), registry: registryWith(echo, definition) };
    preloadPage({ ...input, layoutEngines: layoutEngines() });
    preloadPage({ ...input, layoutEngines: layoutEngines() });
    expect(load).toHaveBeenCalledTimes(1);
    expect(loadingOf(definition.component)?.snapshot().status).toBe("loading");
    expect(loadingOf(echo.component)).toBeUndefined();
  });
});

describe("a layout engine whose library is late", () => {
  const { renderer: _drawnBy, ...rules } = listEngine;
  const places = (template: ListTemplate): LayoutPlacesOf => ({
    height: `${template.cells.length * 50}px`,
    cells: template.cells.map(({ id }, at) => ({
      id,
      left: "0px",
      top: `${at * 50}px`,
      width: "100%",
      height: "50px",
    })),
  });
  function lateEngine() {
    const code = loader<LayoutRendererProps<ListTemplate, ListTemplate>>(listEngine.renderer);
    const engines = createLayoutEngines();
    engines.register(defineLayoutEngine({ ...rules, load: code.load, places }));
    return { ...code, engines };
  }
  const open = (engines: ReturnType<typeof createLayoutEngines>, props: Partial<PageViewProps> = {}) =>
    renderPage(heavy(vi.fn()), { layoutEngines: engines, viewModels: models([cell(), cell({ id: "c2" })]), ...props });

  it("shows where the widgets will stand, then the widgets", async () => {
    const { engines, arrive } = lateEngine();
    open(engines);
    expect(screen.getByTestId("page").getAttribute("data-loading")).toBe("true");
    const waiting = screen.getByTestId("layout-loading");
    expect(waiting.getAttribute("aria-busy")).toBe("true");
    expect(within(waiting).getAllByTestId("layout-place")).toHaveLength(2);
    expect(waiting.querySelector<HTMLElement>(".ww-layout-places")?.style.height).toBe("100px");
    expect(screen.queryByTestId("echo")).toBeNull();

    await arrive();
    expect(screen.queryByTestId("layout-loading")).toBeNull();
    expect(screen.getAllByTestId("echo")).toHaveLength(2);
    expect(screen.getByTestId("page").hasAttribute("data-loading")).toBe(false);
  });

  it("says in one sentence that it did not arrive, tells the host once, and asks again at a press", async () => {
    const { engines, load, arrive, fail } = lateEngine();
    const onError = vi.fn();
    open(engines, { onError });
    await fail();
    const problem = screen.getByTestId("layout-error");
    expect(problem.textContent).toBe(
      "The layout could not be loaded. Load again If that does not help, reload the page.",
    );
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ in: "layout", engine: "list", error: { message: "offline" } });

    fireEvent.click(screen.getByTestId("layout-load-again"));
    expect(load).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("layout-loading")).toBeTruthy();
    await arrive();
    expect(screen.getAllByTestId("echo")).toHaveLength(2);
  });

  it("asks again by itself when the page is opened again, and tells the host only of what fails now", async () => {
    const { engines, load, arrive, fail } = lateEngine();
    const onError = vi.fn();
    open(engines, { onError });
    await fail();
    cleanup();
    open(engines, { onError });
    expect(load).toHaveBeenCalledTimes(2);
    expect(onError).toHaveBeenCalledTimes(1);
    await fail();
    expect(onError).toHaveBeenCalledTimes(2);
    fireEvent.click(screen.getByTestId("layout-load-again"));
    await arrive();
    expect(screen.getAllByTestId("echo")).toHaveLength(2);
    expect(onError).toHaveBeenCalledTimes(2);
  });

  it("shows one block where the engine does not say where the widgets will stand", async () => {
    const code = loader<LayoutRendererProps<ListTemplate, ListTemplate>>(listEngine.renderer);
    const engines = createLayoutEngines();
    engines.register(defineLayoutEngine({ ...rules, load: code.load }));
    open(engines);
    const waiting = screen.getByRole("status", { name: "Loading the layout" });
    expect(waiting.querySelectorAll(".ww-cell-loading")).toHaveLength(1);
    expect(within(waiting).queryAllByTestId("layout-place")).toHaveLength(0);
    await code.arrive();
    expect(screen.getAllByTestId("echo")).toHaveLength(2);
  });

  it("is laid out for editing when the edit began before the library was there", async () => {
    const { engines, arrive } = lateEngine();
    open(engines, { editable: true, onRemoveCell: vi.fn() });
    expect(screen.getByTestId("page").getAttribute("data-layout-mode")).toBe("edit");
    expect(screen.queryByTestId("cell-remove")).toBeNull();
    await arrive();
    expect(screen.getAllByTestId("cell-remove")).toHaveLength(2);
  });

  it("is asked for by the card that holds such a layout, whose places and problem stay in the card", async () => {
    const { engines, load, arrive, fail } = lateEngine();
    // The page's own engine, in the first file: it takes any template that names it.
    engines.register({ ...listEngine, name: "plain", template: z.custom<ListTemplate>(() => true) });
    const box: AnyWidgetDefinition = {
      type: "box",
      io: { inputs: {} },
      events: NO_EVENTS,
      viewModel: widgetBindingsSchema({ inputs: {} }, NO_EVENTS).extend({ content: pageViewModelSchema }),
      contains: ["content"],
      component: function Box({ viewModel }: { viewModel: { content: PageViewModel } }) {
        return <NestedLayout template={viewModel.content} />;
      },
    };
    const page = viewModels(
      [cell(), cell({ id: "card", widget: "box", model: "widgets.box" })],
      {
        echo: { default: { inputs: { value: "demo.text" } } },
        box: { default: { content: { engine: "list", cells: [cell({ id: "inner" })] } } },
      },
      {},
      { engine: "plain" },
    );
    const onError = vi.fn();
    renderPage(box, { layoutEngines: engines, viewModels: page, onError });
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("page").hasAttribute("data-loading")).toBe(false);
    const inner = screen.getByTestId("layout");
    expect(inner.getAttribute("data-loading")).toBe("true");
    expect(within(inner).getAllByTestId("layout-place")).toHaveLength(1);
    // The widget beside the card does not wait.
    expect(screen.getAllByTestId("echo")).toHaveLength(1);

    await fail();
    expect(inner.contains(screen.getByTestId("layout-error"))).toBe(true);
    expect(onError).toHaveBeenCalledTimes(1);
    expect(onError.mock.calls[0]?.[0]).toMatchObject({ in: "layout", engine: "list", error: { message: "offline" } });
    fireEvent.click(screen.getByTestId("layout-load-again"));
    await arrive();
    expect(inner.hasAttribute("data-loading")).toBe(false);
    expect(screen.getAllByTestId("echo")).toHaveLength(2);
  });

  it("is checked, and edited, without the library", () => {
    const { engines, load } = lateEngine();
    expect(engines.get("list")?.cells({ engine: "list", cells: [cell()] })).toHaveLength(1);
    expect(layoutEngineProblems(engines.get("list") as AnyLayoutEngine)).toEqual([]);
    expect(load).not.toHaveBeenCalled();
  });
});
