/**
 * Edit mode's place for the keyboard and the eye (useCellPlace), and the names a page's cells have there: a cell taken
 * off hands the focus to the next one, a cell that arrived is scrolled to, marked and given the focus, and every
 * button says of which cell it is.
 */
import { useState } from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { createEventBus } from "@wirework/events";
import { NO_EVENTS, pageViewModelSchema, widgetBindingsSchema, type AnyWidgetDefinition } from "@wirework/schema";
import { createStore } from "@wirework/store";
import { createLayoutEngines } from "@wirework/engine";
import { defineLayoutEngine } from "../layout";
import { PageView, type PageViewProps } from "../PageView";
import { cell, echo, layoutEngines, listEngine, registryWith, viewModels } from "./fixtures";

const store = createStore({ demo: { text: "hello" } });
const bus = createEventBus();
const registry = registryWith(echo);
const engines = layoutEngines();
const models = (ids: readonly string[]) =>
  viewModels(
    ids.map((id) => cell({ id })),
    { echo: { default: { inputs: { value: "demo.text" } } } },
  );

/** A host whose `onRemoveCell` takes the cell off the page it shows. */
function Host({ ids, ...props }: { ids: readonly string[] } & Partial<PageViewProps>) {
  const [shown, setShown] = useState(ids);
  return (
    <PageView
      page="demo"
      viewModels={models(shown)}
      registry={registry}
      layoutEngines={engines}
      store={store}
      bus={bus}
      editable
      onEditCell={vi.fn()}
      onRemoveCell={(id) => setShown((all) => all.filter((other) => other !== id))}
      {...props}
    />
  );
}

const hide = (id: string) => {
  const button = screen.getAllByTestId("cell-remove").find((element) => element.dataset["cell"] === id);
  if (button === undefined) throw new Error(`no button takes "${id}" off the page`);
  button.focus();
  fireEvent.click(button);
};
/** What has the focus: the button's test id and its cell, or the page itself. */
const focused = () => {
  const { testid, cell: of } = (document.activeElement as HTMLElement).dataset;
  return of === undefined ? testid : `${testid} ${of}`;
};

describe("a cell taken off the page", () => {
  it("regression: hands the keyboard to the same button of the next cell, to the last one's at the end, to the page when none is left", async () => {
    render(<Host ids={["a", "b", "c"]} />);
    hide("a");
    await waitFor(() => expect(focused()).toBe("cell-remove b"));
    hide("c");
    await waitFor(() => expect(focused()).toBe("cell-remove b"));
    hide("b");
    await waitFor(() => expect(focused()).toBe("page"));
  });

  it("leaves the focus alone when the host refused, and offers no button without a callback", () => {
    const refused = vi.fn();
    const { rerender } = render(<Host ids={["a", "b"]} onRemoveCell={refused} />);
    hide("a");
    expect(refused).toHaveBeenCalledWith("a");
    expect(focused()).toBe("cell-remove a");

    rerender(<Host ids={["a", "b"]} onRemoveCell={undefined} />);
    expect(screen.queryByTestId("cell-remove")).toBeNull();
  });
});

describe("a cell that arrived", () => {
  const scrolled = vi.fn();
  /** jsdom lays nothing out: what is on the page has a place, unless it is inside `[hidden]`. */
  const placed = function (this: Element) {
    return (this.closest("[hidden]") === null ? [{}] : []) as unknown as DOMRectList;
  };
  beforeEach(() => {
    vi.stubGlobal("CSS", { escape: (text: string) => text });
    vi.spyOn(Element.prototype, "getClientRects").mockImplementation(placed);
    Element.prototype.scrollIntoView = function () {
      scrolled(this.getAttribute("data-cell"));
    };
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    scrolled.mockClear();
    Reflect.deleteProperty(Element.prototype, "scrollIntoView");
  });
  const marked = () =>
    screen
      .getAllByTestId("list-item")
      .filter((element) => element.dataset["arrived"] === "true")
      .map((element) => element.dataset["cell"]);

  it("is scrolled into view, marked until the next change, and its own tools have the focus", async () => {
    const { rerender } = render(<Host ids={["a", "b", "c"]} />);
    expect(marked()).toEqual([]);
    rerender(<Host ids={["a", "b", "c"]} arrived={{ cellId: "b" }} />);
    await waitFor(() => expect(marked()).toEqual(["b"]));
    expect(scrolled).toHaveBeenCalledExactlyOnceWith("b");
    expect(focused()).toBe("cell-edit b");

    rerender(<Host ids={["a", "b", "c"]} />);
    expect(marked()).toEqual([]);
  });

  it("is led to again when the same cell comes again, and nobody is led anywhere outside edit mode", async () => {
    const { rerender } = render(<Host ids={["a", "b"]} arrived={{ cellId: "b" }} />);
    await waitFor(() => expect(scrolled).toHaveBeenCalledTimes(1));
    rerender(<Host ids={["a", "b"]} arrived={{ cellId: "b" }} />);
    await waitFor(() => expect(scrolled).toHaveBeenCalledTimes(2));

    rerender(<Host ids={["a", "b"]} arrived={{ cellId: "a" }} editable={false} />);
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(marked()).toEqual([]);
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it("regression: come back to from its content, it has the focus on the button that led in, not on the first of its tools", async () => {
    render(<Host ids={[]} {...withTabs("Runs", "History")} arrived={{ cellId: "a", layoutPath: "tabs.1.content" }} />);
    await waitFor(() => expect(focused()).toBe("cell-edit-layout a"));
    expect(document.activeElement?.textContent).toBe("Edit “History”");
    expect(marked()).toEqual(["a"]);
  });

  /** The page's engine with its library on its way until the test says. */
  const lateLibrary = () => {
    const { renderer, ...rules } = listEngine;
    let arrive: () => void = () => undefined;
    const library = new Promise<{ default: typeof renderer }>((resolve) => {
      arrive = () => resolve({ default: renderer });
    });
    const late = createLayoutEngines();
    late.register(defineLayoutEngine({ ...rules, load: () => library }));
    return { late, arrive: () => act(async () => arrive()) };
  };

  it("is led to once the library that lays the page out is there, however late that is", async () => {
    const { late, arrive } = lateLibrary();
    // Every frame at once: whoever counted them would have given up long before the library comes.
    vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => setTimeout(() => next(0), 0));
    render(<Host ids={["a", "b"]} layoutEngines={late} arrived={{ cellId: "b" }} />);
    await new Promise((resolve) => setTimeout(resolve, 200));
    expect(scrolled).not.toHaveBeenCalled();

    await arrive();
    await waitFor(() => expect(marked()).toEqual(["b"]));
    expect(focused()).toBe("cell-edit b");
  });

  it("regression: is only marked when the library comes while the person is in a dialog or a field by then", async () => {
    const { late, arrive } = lateLibrary();
    render(
      <>
        <Host ids={["a", "b"]} layoutEngines={late} arrived={{ cellId: "b" }} />
        <div role="dialog">
          <button data-testid="in-dialog" />
        </div>
      </>,
    );
    screen.getByTestId("in-dialog").focus();
    await arrive();
    await waitFor(() => expect(marked()).toEqual(["b"]));
    expect(focused()).toBe("in-dialog");
    expect(scrolled).not.toHaveBeenCalled();
  });

  it("is led to when the focus is still where it was as the cell was added, in the dialog that closes", async () => {
    const { late, arrive } = lateLibrary();
    const page = (arrived?: { cellId: string }) => (
      <>
        <Host ids={["a", "b"]} layoutEngines={late} arrived={arrived} />
        <div role="dialog">
          <button data-testid="in-dialog" />
        </div>
      </>
    );
    const { rerender } = render(page());
    screen.getByTestId("in-dialog").focus();
    rerender(page({ cellId: "b" }));
    await arrive();
    await waitFor(() => expect(focused()).toBe("cell-edit b"));
  });

  it("takes no focus while the page is out of reach: its text is in its place", async () => {
    render(
      <div inert>
        <Host ids={["a", "b"]} arrived={{ cellId: "b" }} />
      </div>,
    );
    await new Promise((resolve) => requestAnimationFrame(resolve));
    expect(marked()).toEqual([]);
    expect(focused()).toBeUndefined();
  });
});

/** Tabs, each holding a layout. */
const tabsSchema = widgetBindingsSchema({ inputs: {} }, NO_EVENTS).extend({
  tabs: z.array(z.object({ label: z.string(), content: pageViewModelSchema.optional() })),
});
const tabs: AnyWidgetDefinition = {
  type: "tabs",
  io: { inputs: {} },
  events: NO_EVENTS,
  viewModel: tabsSchema,
  contains: ["tabs"],
  component: () => null,
};
const empty = { engine: "list", cells: [] };
const withTabs = (...labels: string[]) => ({
  viewModels: viewModels([cell({ id: "a", widget: "tabs", model: "widgets.a" })], {
    a: { default: { tabs: labels.map((label) => ({ label, content: empty })) } },
  }),
  registry: registryWith(tabs, echo),
  onEditLayout: vi.fn(),
});
const doors = () => screen.getAllByTestId("cell-edit-layout");

describe("the way into a widget's content", () => {
  it("is called “Edit content”, and by its label where there are several", () => {
    const { rerender } = render(<Host ids={[]} {...withTabs("Runs", "")} />);
    expect(doors().map((button) => button.textContent)).toEqual(["Edit “Runs”", "Edit “2”"]);
    rerender(<Host ids={[]} {...withTabs("Runs")} />);
    expect(doors().map((button) => button.textContent)).toEqual(["Edit content"]);
  });
});

describe("a press on a cell's button", () => {
  it("regression: is the button's alone — a layout that opens a tab on a click makes no change of its own out of it", () => {
    const heard = vi.fn();
    render(
      // As a tab around the buttons listens.
      <div onPointerDown={heard} onMouseDown={heard} onClick={heard} role="presentation">
        <Host ids={["a", "b"]} />
      </div>,
    );
    for (const button of [screen.getAllByTestId("cell-edit")[0], screen.getAllByTestId("cell-remove")[0]]) {
      if (button === undefined) throw new Error("the page has no buttons");
      fireEvent.pointerDown(button);
      fireEvent.mouseDown(button);
      fireEvent.click(button);
    }
    expect(heard).not.toHaveBeenCalled();
    expect(screen.getAllByTestId("cell-remove")).toHaveLength(1);
  });
});

describe("the cells' names in edit mode", () => {
  it("says of which cell each button is, and says Hide where the host does", () => {
    const title: PageViewProps["cellTitle"] = (of) => `The ${of.key}`;
    render(<Host ids={["a", "b"]} cellTitle={title} removeLabel="Hide" />);
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      "Edit: The a",
      "Hide: The a",
      "Edit: The b",
      "Hide: The b",
    ]);
    // The words on the button are the short ones.
    expect(screen.getAllByTestId("cell-remove").map((button) => button.textContent)).toEqual(["Hide", "Hide"]);
  });

  it("says it for each cell where the host tells them apart", () => {
    render(<Host ids={["a", "b"]} removeLabel={(id) => (id === "a" ? "Hide" : "Remove")} />);
    expect(screen.getAllByTestId("cell-remove").map((button) => button.textContent)).toEqual(["Hide", "Remove"]);
  });

  it("is as before for a host that gives no names: Edit and Remove", () => {
    render(<Host ids={["a"]} />);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["Edit", "Remove"]);
    expect(screen.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([null, null]);
  });
});
