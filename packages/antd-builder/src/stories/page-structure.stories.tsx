import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, userEvent as events, waitFor, within } from "storybook/test";
import type { EditableTrees } from "@wirework/builder";
import { Customized, twoCounters } from "../__tests__/customized";

/**
 * The page's structure as text, on live hooks: what a change opens on, with Copy, Compare side by side and Visual editor
 * in the strip.
 */
const meta = {
  title: "Builder/PageStructure",
  component: Customized,
  args: { text: true, target: "base", onCommit: fn() },
  // The code of the editor and of the dialogs is there before a story begins: how long it takes to arrive is not what
  // the stories are about.
  loaders: [() => Promise.all([import("../structure-editor"), import("../customize-dialogs")])],
} satisfies Meta<typeof Customized>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A change shows the structure in the page's place; Visual editor shows the page, still being changed. */
export const OpensOnTheStructure: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await canvas.findByRole("textbox", { name: "The page's structure" });
    await expect(text).toHaveTextContent('"widget": "counter"');
    await expect(canvas.getByTestId("shown-cells")).not.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /Visual editor/ }));
    await expect(canvas.getByRole("button", { name: "Take off visits" })).toBeVisible();
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.getByRole("button", { name: /Text editor/ })).toBeVisible();
  },
};

/** A widget hidden on the page is marked in the text as gone; undone at its mark, it is on the page again. */
export const AWidgetHiddenOnThePage: Story = {
  args: { target: "user" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    await field(canvas);
    await userEvent.click(canvas.getByRole("button", { name: /Visual editor/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Take off orders" }));
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("1 change, not saved yet.");
    await userEvent.click(canvas.getByRole("button", { name: /Text editor/ }));
    const text = await field(canvas);
    await waitFor(() => expect(marked(text, "removed").join()).toContain('"id": "orders"'));
    await expect(said(canvas)).toHaveTextContent("Difference 1 of 1");
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("Changes, not saved yet.");

    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(1));
    await userEvent.click(lastUndo(canvas));
    await expect(said(canvas)).toHaveTextContent("Nothing differs from the saved layout");
    await expect(canvas.getByRole("button", { name: "Done" })).toBeEnabled();
    await userEvent.click(canvas.getByRole("button", { name: /Visual editor/ }));
    await expect(canvas.getByRole("button", { name: "Take off orders" })).toBeVisible();
  },
};

/** A text the page cannot take says why under the strip's buttons, and Save waits until it is put right. */
export const ATextWithAProblem: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await canvas.findByRole("textbox", { name: "The page's structure" });
    await userEvent.click(text);
    await userEvent.keyboard("x");
    await waitFor(() =>
      expect(canvas.getByTestId("page-structure-problem")).toHaveTextContent("The text is not valid JSON"),
    );
    await expect(canvas.getByTestId("page-save")).toBeDisabled();
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("Changes, not saved yet.");
    await userEvent.click(canvas.getByRole("button", { name: /Visual editor/ }));
    const question = await within(document.body).findByRole("dialog");
    await expect(question).toHaveTextContent("Discard what you changed in the text?");
    await userEvent.click(within(question).getByRole("button", { name: "Keep editing" }));
    await waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());
    await userEvent.click(text);
    await userEvent.keyboard("{Control>}z{/Control}{Meta>}z{/Meta}");
    await waitFor(() => expect(canvas.getByTestId("page-structure-problem")).toBeEmptyDOMElement());
    await expect(canvas.getByRole("button", { name: "Done" })).toBeEnabled();
    await expect(args.onCommit).not.toHaveBeenCalled();
  },
};

/** The strip's own Undo takes a broken text back as well. */
export const UndoTakesBackABrokenText: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    await userEvent.click(await canvas.findByRole("textbox", { name: "The page's structure" }));
    await userEvent.keyboard("x");
    await waitFor(() => expect(canvas.getByTestId("page-save")).toBeDisabled());
    await userEvent.click(canvas.getByTestId("page-undo"));
    await waitFor(() => expect(canvas.getByTestId("pending-changes")).toHaveTextContent("No changes yet."));
    await expect(canvas.getByRole("button", { name: "Done" })).toBeEnabled();
  },
};

/* ---- what changed since the layout was saved ---- */

const cellOf = (id: string) => ({ id, widget: "counter", model: "widgets.visits", template: "default" });
const layoutOf = (...ids: string[]) => ({ engine: "list", cells: ids.map(cellOf) });
const textOf = (...ids: string[]) => JSON.stringify(layoutOf(...ids), null, 2);
const pageOf = (...ids: string[]): EditableTrees => {
  const { viewModels, userViewModels } = twoCounters();
  return { viewModels: { ...viewModels, pages: { demo: { default: layoutOf(...ids) } } }, userViewModels };
};
/** A page of four cells: enough for changes that are apart from each other. */
const fourCells = pageOf("one", "two", "three", "four");
/** "one" under another name, "two" taken out, "new" put in before "four". */
const CHANGED = textOf("uno", "three", "new", "four");

type Canvas = Pick<ReturnType<typeof within>, "findByRole" | "queryAllByRole">;
const field = (canvas: Canvas) => canvas.findByRole("textbox", { name: "The page's structure" });
/** What is said of the differences, above the text. */
const said = (canvas: Pick<ReturnType<typeof within>, "getByTestId">) => canvas.getByTestId("structure-differences");
const undoButtons = (canvas: Canvas): HTMLElement[] => canvas.queryAllByRole("button", { name: /^Undo / });
function lastUndo(canvas: Canvas): HTMLElement {
  const button = undoButtons(canvas).at(-1);
  if (button === undefined) throw new Error("there is no change to undo");
  return button;
}
/** The lines marked as a kind of change, as a person reads them. */
const marked = (text: HTMLElement, kind: string) =>
  [...text.querySelectorAll(`[data-change="${kind}"]`)].map((line) => line.textContent);
/** The characters marked inside the changed lines: CodeMirror's documented class name. */
const characters = (text: HTMLElement) =>
  [...text.querySelectorAll('[data-change="changed"] .cm-changedText')].map((part) => part.textContent);

/** The whole text replaced: everything selected — with the key of either system —, the new text put over it. */
async function write(text: HTMLElement, content: string) {
  await events.click(text);
  await events.keyboard("{Control>}a{/Control}{Meta>}a{/Meta}");
  await events.paste(content);
}
const undoKey = () => events.keyboard("{Control>}z{/Control}{Meta>}z{/Meta}");

/** What "select all, copy" takes from the text. */
async function copied(text: HTMLElement): Promise<string> {
  await events.click(text);
  await events.keyboard("{Control>}a{/Control}{Meta>}a{/Meta}");
  const clipboardData = new DataTransfer();
  text.dispatchEvent(new ClipboardEvent("copy", { clipboardData, bubbles: true, cancelable: true }));
  return clipboardData.getData("text/plain");
}

/** Every group of changed lines is marked by its kind, says which lines it is about, and is put back alone. */
export const WhatChangedIsMarked: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await field(canvas);
    await expect(undoButtons(canvas)).toHaveLength(0);
    await expect(text.querySelectorAll("[data-change]")).toHaveLength(0);
    await expect(said(canvas)).toHaveTextContent("Nothing differs from the saved layout");

    await write(text, CHANGED);
    await waitFor(() =>
      expect(undoButtons(canvas).map((button) => button.getAttribute("aria-label"))).toEqual([
        "Undo the change in line 5",
        "Undo what was removed before line 10",
        "Undo what was added in lines 16–21",
      ]),
    );
    await expect(said(canvas)).toHaveTextContent("3 differences from the saved layout");
    await expect(marked(text, "changed")).toEqual(['      "id": "uno",']);
    await expect(characters(text)).toEqual(["uno"]);
    // The look of the marks is another package's, and comes with this one's stylesheet: a host imports no other.
    const sign = text.querySelector('[data-change="changed"]') ?? document.body;
    await expect(getComputedStyle(sign, "::before").content).toBe('"~"');
    await expect(marked(text, "added")).toHaveLength(6);
    await expect(marked(text, "removed").join()).toContain('"id": "one"');
    await expect(marked(text, "removed").join()).toContain('"id": "two"');
    // What was removed is shown, and is no part of the text: it is never copied.
    await expect(await copied(text)).toBe(CHANGED);

    // The second one back: the others stay, and the undo key takes it back.
    await userEvent.click(canvas.getByRole("button", { name: /^Undo what was removed/ }));
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(2));
    await expect(await copied(text)).toBe(textOf("uno", "two", "three", "new", "four"));
    await undoKey();
    await expect(await copied(text)).toBe(CHANGED);
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(3));

    // One after the other, with the keyboard: it goes to "Bring back", and at the end nothing is marked.
    for (const left of [2, 1, 0]) {
      undoButtons(canvas)[0]?.focus();
      await userEvent.keyboard("{Enter}");
      await waitFor(() => expect(undoButtons(canvas)).toHaveLength(left));
      await expect(canvas.getByRole("button", { name: /^Bring back/ })).toHaveFocus();
    }
    await expect(text.querySelectorAll("[data-change]")).toHaveLength(0);
    await expect(said(canvas)).toHaveTextContent("Nothing differs from the saved layout");
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("No changes yet");

    // Written in another way, the text differs and the page does not: both are said, and there is nothing to save.
    await write(text, JSON.stringify(layoutOf("one", "two", "three", "four")));
    await waitFor(() => expect(said(canvas)).toHaveTextContent("Difference 1 of 1"));
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("The text differs, the page does not");
    await expect(canvas.getByRole("button", { name: "Done" })).toBeEnabled();
  },
};

/** The keyboard stays on the button it pressed: "Next" twice is two differences on, and never a line put in the text. */
export const FromOneDifferenceToTheNext: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await field(canvas);
    const next = canvas.getByRole("button", { name: "Next difference" });
    const bringBack = canvas.getByRole("button", { name: /^Bring back/ });
    await expect(next).toHaveAttribute("aria-disabled", "true");
    await write(text, CHANGED);
    await waitFor(() => expect(next).toHaveAttribute("aria-disabled", "false"));
    next.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(said(canvas)).toHaveTextContent("Difference 1 of 3"));
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(said(canvas)).toHaveTextContent("Difference 2 of 3"));
    await expect(next).toHaveFocus();
    await userEvent.click(canvas.getByRole("button", { name: "Previous difference" }));
    await waitFor(() => expect(said(canvas)).toHaveTextContent("Difference 1 of 3"));

    // Undone with its arrow, a difference can be brought back: with its button, or with the key for Undo pressed there.
    await expect(bringBack).toHaveAttribute("aria-disabled", "true");
    for (const again of ["{Enter}", "{Control>}z{/Control}{Meta>}z{/Meta}"]) {
      await waitFor(() => expect(undoButtons(canvas)).toHaveLength(3));
      await userEvent.click(canvas.getByRole("button", { name: /^Undo what was removed/ }));
      await waitFor(() => expect(undoButtons(canvas)).toHaveLength(2));
      await expect(bringBack).toHaveFocus();
      await expect(bringBack).toHaveAttribute("aria-disabled", "false");
      await userEvent.keyboard(again);
      await waitFor(() => expect(said(canvas)).toHaveTextContent("Difference 2 of 3"));
      await expect(bringBack).toHaveAttribute("aria-disabled", "true");
    }

    // The rows that were removed are no text: with a double click on them, a key changes nothing.
    // They get their mark when the editor measures itself, a frame after the text has changed.
    const row = await waitFor(() => {
      const [first] = text.querySelectorAll('[data-change="removed"] .cm-deletedLine');
      if (first === undefined) throw new Error("nothing was removed");
      return first;
    });
    await userEvent.dblClick(row);
    await userEvent.keyboard("{Backspace}{Enter}x");
    await expect(await copied(text)).toBe(CHANGED);
  },
};

/** A page of sixty cells: more than there is room for, so that most of the text is out of sight. */
const sixtyCells = pageOf(...Array.from({ length: 60 }, (_, index) => `cell-${index + 1}`));

/** What was done in the visual editor is in sight when the text is shown again, however far down it is. */
export const OpensOnTheFirstDifference: Story = {
  args: { trees: sixtyCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    await userEvent.click(canvas.getByRole("button", { name: /Visual editor/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Take off cell-50" }));
    await userEvent.click(canvas.getByRole("button", { name: /Text editor/ }));
    const text = await field(canvas);
    await waitFor(() => expect(said(canvas)).toHaveTextContent("Difference 1 of 1"));
    const scroller = text.closest(".cm-scroller")?.getBoundingClientRect() ?? new DOMRect();
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(1));
    const { top, bottom } = lastUndo(canvas).getBoundingClientRect();
    await expect(top).toBeGreaterThan(scroller.top);
    await expect(bottom).toBeLessThan(scroller.bottom);
    // How many there are, and the way to them, stand above the text.
    await expect(said(canvas).getBoundingClientRect().bottom).toBeLessThanOrEqual(scroller.top);
  },
};

/** In a window narrower than the lines they are wrapped: the undo button stays in sight while a line's end is written. */
export const InANarrowWindow: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await field(canvas);
    const section: unknown = text.closest(".ww-structure");
    const scroller: unknown = text.closest(".cm-scroller");
    if (!(section instanceof HTMLElement && scroller instanceof HTMLElement)) throw new Error("no editor");
    section.style.width = "16rem";
    await write(text, textOf("one", "two", "three", "a cell of a very long name"));
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(1));
    await userEvent.click(canvas.getByRole("button", { name: /Next difference/ }));
    text.focus();
    await userEvent.keyboard("{End}{End}");
    // Put in as a clipboard's text: a key this driver only imitates writes where the browser's caret is, not the editor's.
    await userEvent.paste("x");
    await waitFor(() => expect(text).toHaveTextContent('long name",x'));
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(1));
    const numbers = scroller.querySelector(".cm-gutters")?.getBoundingClientRect();
    await expect(lastUndo(canvas).getBoundingClientRect().left).toBeGreaterThanOrEqual(numbers?.right ?? Infinity);
    await expect(scroller.scrollWidth).toBe(scroller.clientWidth);
  },
};

/** What was changed on the page before is marked in the text too, and a text that is no JSON is compared as any other. */
export const ChangesBeforeTheText: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    await write(await field(canvas), textOf("one", "three", "four"));
    await userEvent.click(canvas.getByRole("button", { name: /Visual editor/ }));
    await userEvent.click(canvas.getByRole("button", { name: /Text editor/ }));
    const text = await field(canvas);
    await waitFor(() => expect(marked(text, "removed").join()).toContain('"id": "two"'));
    await userEvent.click(text);
    await userEvent.keyboard("x");
    await waitFor(() => expect(canvas.getByTestId("page-structure-problem")).toHaveTextContent("is not valid JSON"));
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(2));
    // The line that broke the text put back: the text is whole again, and saved. The next edit starts with no marks.
    const broken = undoButtons(canvas).find((button) => button.dataset["kind"] === "changed");
    if (broken === undefined) throw new Error("the broken line has no undo");
    await userEvent.click(broken);
    await waitFor(() => expect(canvas.getByTestId("page-structure-problem")).toBeEmptyDOMElement());
    await userEvent.click(canvas.getByRole("button", { name: "Save for everyone" }));
    await expect(args.onCommit).toHaveBeenCalledTimes(1);
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    await expect((await field(canvas)).querySelectorAll("[data-change]")).toHaveLength(0);
    await expect(undoButtons(canvas)).toHaveLength(0);
  },
};

/* ---- the two side by side ---- */

const compareButton = (canvas: Pick<ReturnType<typeof within>, "getByRole">) =>
  canvas.getByRole("button", { name: /Compare side by side/ });
/** The dialog, once its sides are drawn: it, the saved text, the text as it is now. */
async function comparison() {
  const dialog = await within(document.body).findByRole("dialog");
  const inside = within(dialog);
  const saved = await inside.findByRole("textbox", { name: "The saved layout — read only" });
  return { inside, saved, now: inside.getByRole("textbox", { name: "The text as it is now" }) };
}
const closed = () => waitFor(() => expect(within(document.body).queryByRole("dialog")).toBeNull());

/** The saved layout and the text beside each other: the same marks, the same undo — and one text, one Undo with the editor. */
export const SideBySide: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await field(canvas);
    // Nothing to compare yet; the button is there, and says so.
    await expect(compareButton(canvas)).toBeDisabled();
    await write(text, CHANGED);
    await userEvent.click(compareButton(canvas));
    const { inside, saved, now } = await comparison();
    await waitFor(() =>
      expect(undoButtons(inside).map((button) => button.getAttribute("aria-label"))).toEqual([
        "Undo the change in line 5",
        "Undo what was removed before line 10",
        "Undo what was added in lines 16–21",
      ]),
    );
    await expect(marked(saved, "changed")).toEqual(['      "id": "one",']);
    await expect(characters(saved)).toEqual(["one"]);
    await expect(marked(now, "changed")).toEqual(['      "id": "uno",']);
    await expect(characters(now)).toEqual(["uno"]);
    await expect(marked(saved, "removed").join()).toContain('"id": "two"');
    await expect(marked(now, "added").join()).toContain('"id": "new"');
    await expect(saved).toHaveAttribute("aria-readonly", "true");

    // The second one back: here and in the editor under the dialog, and the undo key takes it back in both.
    await userEvent.click(inside.getByRole("button", { name: /^Undo what was removed/ }));
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(2));
    await expect(inside.getByRole("button", { name: /^Bring back/ })).toHaveFocus();
    await expect(await copied(now)).toBe(textOf("uno", "two", "three", "new", "four"));
    // The keyboard stays where the mouse put it, though the editor under the dialog is told of it.
    await expect(now).toHaveFocus();
    await waitFor(() => expect(undoButtons(canvas)).toHaveLength(2));
    await undoKey();
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(3));
    await expect(await copied(now)).toBe(CHANGED);

    // What is written on the right is the text, until it is no JSON: then the dialog says why, as the strip does.
    await write(now, `${CHANGED}x`);
    await waitFor(() =>
      expect(inside.getByTestId("structure-compare-problem")).toHaveTextContent("The text is not valid JSON"),
    );
    await expect(now).toHaveAttribute("aria-invalid", "true");
    await expect(canvas.getByTestId("page-structure-problem")).toHaveTextContent("The text is not valid JSON");
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(4));
    await userEvent.click(lastUndo(inside));
    await waitFor(() => expect(inside.getByTestId("structure-compare-problem")).toBeEmptyDOMElement());

    // Escape closes it, the keyboard is on its button again, and the text is what was made of it there.
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect(compareButton(canvas)).toHaveFocus();
    await expect(await copied(text)).toBe(CHANGED);
    await undoKey();
    await expect(await copied(text)).toBe(`${CHANGED}x`);
  },
};

/** The dialog's corner takes the arrow keys, down to a smallest size; with every change undone the text has the focus after it. */
export const SideBySideResized: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await field(canvas);
    await write(text, textOf("uno", "two", "three", "four"));
    await userEvent.click(compareButton(canvas));
    const { inside } = await comparison();
    const corner = inside.getByRole("button", { name: /^Resize/ });
    const size = () => corner.closest("[data-resizable]")?.getBoundingClientRect() ?? new DOMRect();
    const before = size();
    corner.focus();
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowUp}");
    await expect(size().width).toBeCloseTo(before.width - 64, 0);
    await expect(size().height).toBeCloseTo(before.height - 32, 0);
    await expect(size().left).toBeCloseTo(before.left, 0);
    await userEvent.keyboard("{ArrowUp>40/}");
    await expect(size().height).toBeCloseTo(320, 0);
    await expect(inside.getByTestId("structure-compare-differences")).toBeVisible();

    await waitFor(() => expect(undoButtons(inside)).toHaveLength(1));
    await userEvent.click(lastUndo(inside));
    await waitFor(() =>
      expect(inside.getByTestId("structure-compare-differences")).toHaveTextContent("Nothing differs"),
    );
    await userEvent.click(inside.getByRole("button", { name: "Close" }));
    await closed();
    await expect(compareButton(canvas)).toBeDisabled();
    await waitFor(() => expect(text).toHaveFocus());
  },
};

/** Where two sides have no room — a phone held upright — it is one text: the saved lines above the new ones, the rest put away. */
export const ComparedInANarrowDialog: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const text = await field(canvas);
    await write(text, textOf("one", "two", "three", "fourth"));
    await userEvent.click(compareButton(canvas));
    const { inside } = await comparison();
    inside.getByRole("button", { name: /^Resize/ }).focus();
    await userEvent.keyboard("{ArrowLeft>40/}");
    await waitFor(() => expect(inside.queryByRole("textbox", { name: /^The saved layout/ })).toBeNull());
    const now = await inside.findByRole("textbox", { name: "The text as it is now" });
    await waitFor(() => expect(marked(now, "changed")).toEqual(['      "id": "fourth",']));
    await expect(marked(now, "removed").join()).toContain('"id": "four"');
    await expect(inside.getByTestId("structure-compare-differences")).toHaveTextContent("Difference 1 of 1");
    // What stands around the change is shown, with the name of its widget; what nothing happened to is one row.
    const row = within(now).getByText(/unchanged lines/);
    await expect(now).not.toHaveTextContent('"id": "one"');
    await userEvent.click(row);
    await waitFor(() => expect(now).toHaveTextContent('"id": "one"'));

    // The same undo and the same way back, and one text with the editor under it.
    await userEvent.click(lastUndo(inside));
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(0));
    await expect(inside.getByTestId("structure-compare-differences")).toHaveTextContent("Nothing differs");
    await userEvent.click(inside.getByRole("button", { name: /^Bring back/ }));
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(1));
    await expect(await copied(now)).toBe(textOf("one", "two", "three", "fourth"));

    // Pulled wide again there are two sides.
    inside.getByRole("button", { name: /^Resize/ }).focus();
    await userEvent.keyboard("{ArrowRight>40/}");
    await inside.findByRole("textbox", { name: "The saved layout — read only" });
    await userEvent.keyboard("{Escape}");
    await closed();
    await expect(await copied(text)).toBe(textOf("one", "two", "three", "fourth"));
  },
};

/** How far apart a line is on the two sides, at the most: of the lines that name a cell both have. */
function apart(saved: HTMLElement, now: HTMLElement): number {
  const places = (side: HTMLElement) =>
    new Map(
      [...side.querySelectorAll(".cm-line")].flatMap((line) =>
        line.textContent.includes('"id"') ? [[line.textContent, line.getBoundingClientRect().top] as const] : [],
      ),
    );
  const there = places(now);
  return Math.max(...[...places(saved)].map(([line, top]) => Math.abs(top - (there.get(line) ?? top))));
}

/** The same lines stay beside each other however fast the size changes — a quick pull, a phone turned round. */
export const SideBySideStaysLevel: Story = {
  args: { trees: fourCells },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    const long = "a name so long that it takes one line of a wide comparison, and several lines of a narrow one";
    await write(await field(canvas), textOf(long, "two", "three", "new", "four"));
    await userEvent.click(compareButton(canvas));
    const { inside, saved, now } = await comparison();
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(2));
    const height = () => now.querySelector(".ww-text-changed")?.getBoundingClientRect().height ?? 0;
    const before = height();
    const sides: unknown = now.closest(".ww-compare-sides");
    if (!(sides instanceof HTMLElement)) throw new Error("no sides");
    /** In one step, and right after something was drawn: what the end of a quick pull is. */
    const resizeAtOnce = async (width: string) => {
      await userEvent.click(now);
      sides.style.width = width;
    };
    await resizeAtOnce("38rem");
    await waitFor(() => expect(height()).toBeGreaterThan(before));
    await waitFor(() => expect(apart(saved, now)).toBeLessThanOrEqual(1));
    await resizeAtOnce("");
    await waitFor(() => expect(height()).toBe(before));
    await waitFor(() => expect(apart(saved, now)).toBeLessThanOrEqual(1));
  },
};

/** Somebody else saves the page while the two stand side by side: the left side is what is saved now. */
export const SavedMeanwhile: Story = {
  args: {
    trees: fourCells,
    theirs: pageOf("one", "two", "three", "last"),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    await write(await field(canvas), textOf("uno", "two", "three", "four"));
    await userEvent.click(compareButton(canvas));
    const { inside, saved, now } = await comparison();
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(1));
    await events.click(canvas.getByText("Somebody else saves"));
    await waitFor(() => expect(marked(saved, "changed").join()).toContain('"id": "last"'));
    await expect(marked(now, "changed")).toEqual(['      "id": "uno",', '      "id": "four",']);
    await waitFor(() => expect(undoButtons(inside)).toHaveLength(2));
    await expect(inside.getByTestId("structure-compare-problem")).not.toBeEmptyDOMElement();
  },
};

/* ---- the whole page as text ---- */

/** A page that the role "admin" sees in a version of its own. */
const pageWithRole = (): EditableTrees => {
  const { viewModels, userViewModels } = twoCounters();
  const placed = (id: string) => ({ id, widget: "counter", model: `widgets.${id}`, template: "default" });
  const admin = { engine: "list", cells: [placed("visits"), placed("orders")] };
  return {
    viewModels: { ...viewModels, roles: { admin: { pages: { demo: { view: "admin", templates: { admin } } } } } },
    userViewModels,
  };
};
type Screen = Pick<
  ReturnType<typeof within>,
  "getByRole" | "findByRole" | "getByTestId" | "findByTestId" | "queryAllByTestId" | "queryAllByRole"
>;
const names = (canvas: Screen): (string | null)[] =>
  canvas.queryAllByTestId("structure-name").map((name: HTMLElement) => name.textContent);

/** Everyone's page begun, with the text of all of it: the switch, and the field it leads to. */
async function wholePage(canvas: Screen): Promise<HTMLElement> {
  await events.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
  const choice = within(await canvas.findByTestId("structure-view"));
  // Its code is a file of its own, which the edit has just asked for.
  await waitFor(() => expect(choice.getByRole("radio", { name: "Whole page" })).toBeEnabled());
  // The switch's button lies over the radio it stands for.
  await events.click(choice.getByText("Whole page"));
  return canvas.findByRole("textbox", { name: "The whole page" });
}
/** Some words of the text put in the place of others: found with Find, `times` places on, which leaves them selected. */
async function change(canvas: Screen, was: string, is: string, times = 1) {
  await events.click(canvas.getByTestId("structure-find-open"));
  // What was looked for last stands there still.
  await events.clear(await canvas.findByRole("textbox", { name: "Find" }));
  await events.paste(was);
  await events.keyboard("{Enter}".repeat(times));
  await events.keyboard("{Escape}");
  await events.paste(is);
}

/** The strip made narrower than Save's words: they wrap, and neither Save nor its arrow goes out of it. */
async function staysInside(strip: HTMLElement, buttons: HTMLElement[]) {
  strip.style.width = "16rem";
  const { left, right } = strip.getBoundingClientRect();
  const boxes = buttons.map((button) => button.getBoundingClientRect());
  for (const box of boxes) {
    await expect(box.left).toBeGreaterThanOrEqual(left);
    await expect(box.right).toBeLessThanOrEqual(right);
  }
  await expect(new Set(boxes.map((box) => box.height)).size).toBe(1);
  strip.style.width = "";
}

/**
 * An administrator's: each widget's name stands at its place, with everything the widget is set to; another role's part
 * is put away, and Save names the role once that part was changed as well.
 */
export const TheWholePage: Story = {
  args: { wholePage: true, trees: pageWithRole() },
  play: async ({ canvas, args }) => {
    const text = await wholePage(canvas);
    await waitFor(() => expect(names(canvas)).toEqual(expect.arrayContaining(["Visits Counter", "Orders Counter"])));
    await expect(text).toHaveTextContent('"label": "Visits"');
    await expect(said(canvas)).toHaveTextContent("Nothing differs from the saved page");

    await change(canvas, '"label": "Visits"', '"label": "Guests"');
    await waitFor(() => expect(names(canvas)).toContain("Guests Counter"));
    await expect(said(canvas)).toHaveTextContent("Difference 1 of 1");
    await expect(canvas.getByTestId("structure-said")).toHaveTextContent("Guests");
    await expect(canvas.getByRole("button", { name: "Save for everyone" })).toBeEnabled();

    // The same widget once more: where the role sees it, in a part of the text that was put away.
    await change(canvas, '"id": "orders"', '"id": "sales"', 2);
    const save = await canvas.findByRole("button", { name: "Save for everyone and the admin role" });
    await staysInside(canvas.getByTestId("edit-banner"), [save, canvas.getByTestId("save-others")]);
    await events.click(save);
    await expect(args.onCommit).toHaveBeenCalledTimes(1);
  },
};

/** What the page cannot take is said under its line, the strip says where that is, and what is above the text stays in its place. */
export const AMistakeInTheWholePage: Story = {
  args: { wholePage: true },
  play: async ({ canvas }) => {
    const text = await wholePage(canvas);
    const strip = canvas.getByTestId("edit-banner");
    const height = strip.getBoundingClientRect().height;
    await change(canvas, '"widget": "counter"', '"widget": "countre"');
    const words = "There is no kind of widget called “countre”. Did you mean “counter”?";
    const mistake = await within(text).findByText(words);
    await expect(mistake).toBeVisible();
    await expect(mistake.getBoundingClientRect().left).toBeGreaterThan(text.getBoundingClientRect().left);
    await expect(canvas.getByTestId("page-structure-problem")).toHaveTextContent(/^A mistake in line \d+\./);
    await expect(within(strip).getByText(words).getBoundingClientRect().width).toBeLessThanOrEqual(1);
    await expect(strip.getBoundingClientRect().height).toBe(height);
    await expect(canvas.getByTestId("page-save")).toBeDisabled();
    await undoKey();
    await waitFor(() => expect(within(text).queryByText(words)).toBeNull());
    await expect(canvas.getByRole("button", { name: "Done" })).toBeEnabled();
  },
};

/** On a phone's width the switch, Find and the line about the caret have room, and no line of the text goes out of it. */
export const TheWholePageInANarrowWindow: Story = {
  args: { wholePage: true, trees: pageWithRole() },
  play: async ({ canvas }) => {
    const text = await wholePage(canvas);
    const section: unknown = text.closest(".ww-structure");
    const scroller: unknown = text.closest(".cm-scroller");
    if (!(section instanceof HTMLElement && scroller instanceof HTMLElement)) throw new Error("no editor");
    section.style.width = "22rem";
    await events.click(canvas.getByTestId("structure-find-open"));
    const find = await canvas.findByRole("textbox", { name: "Find" });
    await waitFor(() => expect(scroller.scrollWidth).toBe(scroller.clientWidth));
    const { left, right } = section.getBoundingClientRect();
    const panel = within(canvas.getByTestId("structure-find"));
    // To look for something takes less room than to replace it, which is there with a press.
    const high = find.closest(".cm-search");
    const instead: unknown = high?.querySelector('input[name="replace"]');
    const before = high?.getBoundingClientRect().height ?? 0;
    await expect(instead).not.toBeVisible();
    await events.click(panel.getByRole("button", { name: "Replace…" }));
    await expect(instead).toBeVisible();
    await expect(high?.getBoundingClientRect().height).toBeGreaterThan(before + 50);
    const controls = [...(high?.querySelectorAll("input, button") ?? []), canvas.getByTestId("structure-said")];
    await expect(controls.length).toBeGreaterThan(3);
    for (const control of controls) {
      const box = control.getBoundingClientRect();
      await expect(box.left).toBeGreaterThanOrEqual(left);
      await expect(box.right).toBeLessThanOrEqual(right + 1);
    }
  },
};

/** In an administrator's edit for themselves the whole page is not theirs to change: the switch is there, with the reason. */
export const TheWholePageIsNotForOneself: Story = {
  args: { wholePage: true, target: "user" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    await field(canvas);
    await expect(canvas.getByRole("radio", { name: "Whole page" })).toBeDisabled();
    await expect(canvas.getByTestId("structure-view-hint")).toBeVisible();
    await expect(canvas.getByTestId("structure-view-hint")).toHaveTextContent(/is the same for everybody/);
  },
};
