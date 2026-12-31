import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, fn, waitFor, within } from "storybook/test";
import { getPath } from "@wirework/schema";
import { Customized, nestedCards, twoCounters } from "../__tests__/customized";

/** The page "demo" with a version of my own under a name beside the team's: only "Visits" is on it. */
const withMine = twoCounters({
  pages: {
    demo: {
      view: "mine",
      templates: {
        mine: {
          engine: "list",
          cells: [{ id: "visits", widget: "counter", model: "widgets.visits", template: "default" }],
        },
      },
    },
  },
});

const LONG_NAME = "Everything the people in the north and in the south have reported since the first of January";
/** The cards in cards, with a long name for the one in the middle and the one inside it. */
const longNames = () => {
  const trees = nestedCards();
  for (const id of ["numbers", "details"])
    Object.assign(getPath(trees.viewModels, `widgets.${id}.default`) ?? {}, { title: LONG_NAME });
  return trees;
};

/**
 * The page's customization in one bar, on live hooks: what the page is shown as, the button that says whose page it
 * changes — and the strip while it is changed.
 */
const meta = {
  title: "Builder/CustomizeBar",
  component: Customized,
  args: { target: "user", knownRoles: ["qa", "admin"], onCommit: fn() },
  // The code of the dialogs is there before a story begins: how long it takes to arrive is not what the stories are about.
  loaders: [() => import("../customize-dialogs")],
  argTypes: {
    editLock: { control: "select", options: [undefined, "permission", "loading"] },
    target: { control: "select", options: ["user", "base"] },
  },
} satisfies Meta<typeof Customized>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = () => within(document.body);

/**
 * An entry of a menu that was just opened. The menu takes the keyboard three frames after it opens, whatever was chosen
 * by then: pressed sooner than a person can, the entry's dialog would lose the keyboard to it, and what is typed with it.
 */
async function entryOf(name: RegExp): Promise<HTMLElement> {
  const entry = await page().findByRole("menuitem", { name });
  await waitFor(() => expect(entry.closest('[role="menu"]')).toContainElement(document.activeElement as HTMLElement));
  return entry;
}

/** A page taller than the window, however little is on it. */
const tall: NonNullable<Story["decorators"]> = [
  (Story) => (
    <div style={{ minHeight: "200vh" }}>
      <Story />
    </div>
  ),
];

/** At rest: what the page is shown as, and one button that says whose page it changes. */
export const Viewing: Story = {
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByTestId("page-views")).toHaveTextContent("Showing Original page");
    // One version is a word, not a list of one.
    await expect(canvas.queryByTestId("page-view-select")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    await expect(canvas.getByTestId("edit-banner")).toHaveTextContent(
      "You are changing this page for yourself. Nobody else will see it.",
    );
  },
};

/** Behind the button's arrow: the same for somebody else, each saying what it means, and each beginning at once. */
export const ChoosingTheAudience: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Customize for somebody else" }));
    const hint = await page().findByText("The shared page everybody starts from");
    // (The list opens with a motion: there at once, seen a moment later.)
    await waitFor(() => expect(hint).toBeVisible());
    await userEvent.click(page().getByText("Customize for the admin role"));
    const strip = await canvas.findByTestId("edit-banner");
    await expect(strip).toHaveTextContent("You are changing this page for everybody with the admin role.");
    await expect(strip).toHaveAttribute("data-audience", "role");
  },
};

/** What was taken off is one change: Undo takes it back, Redo brings it again, and nothing under the strip moves. */
export const UndoTakesBackOneChange: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    const strip = canvas.getByTestId("edit-banner");
    const height = strip.getBoundingClientRect().height;
    await expect(canvas.getByTestId("page-undo")).toBeDisabled();
    await userEvent.click(canvas.getByRole("button", { name: "Take off orders" }));
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("1 change, not saved yet.");
    await expect(canvas.getByRole("button", { name: /Hidden \(1\)/ })).toBeEnabled();
    await expect(strip.getBoundingClientRect().height).toBe(height);
    await userEvent.click(canvas.getByTestId("page-undo"));
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("No changes yet.");
    await expect(canvas.getByRole("button", { name: "Take off orders" })).toBeVisible();
    // There is no more to undo: the keyboard goes on to Redo.
    await expect(canvas.getByTestId("page-redo")).toHaveFocus();
  },
};

/** While the page is changed the strip says which version; with changes unsaved, Discard asks first. */
export const EditingAsksBeforeDiscarding: Story = {
  args: { trees: withMine },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    await expect(canvas.getByTestId("edit-banner-note")).toHaveTextContent("Version: mine");
    await userEvent.click(canvas.getByRole("button", { name: "Take off visits" }));
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    const question = await page().findByRole("dialog");
    await expect(question).toHaveTextContent("Discard 1 unsaved change?");
    await userEvent.click(within(question).getByRole("button", { name: "Keep editing" }));
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("1 change, not saved yet.");
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    await userEvent.click(within(await page().findByRole("dialog")).getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(canvas.queryByTestId("edit-banner")).toBeNull());
    await expect(canvas.getByRole("button", { name: "Take off visits" })).toBeVisible();
    await expect(args.onCommit).not.toHaveBeenCalled();
  },
};

/** Save as opens a dialog that says who the view is for; saved, a toast says so and the new view is shown. */
export const SavingAsANewView: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByTestId("view-actions"));
    await userEvent.click(await entryOf(/Save as a new version…/));
    const dialog = await page().findByRole("dialog");
    await expect(within(dialog).getByTestId("view-audience")).toHaveTextContent("Saved for: Only me");
    const name = within(dialog).getByTestId("view-name");
    await expect(name).toHaveValue("Original page copy");
    await userEvent.clear(name);
    await userEvent.type(name, "tight{Enter}");
    const toast = await page().findByText("Saved the version “tight”");
    await waitFor(() => expect(toast).toBeVisible());
    // Two versions now: a list to choose from, and the way back.
    await waitFor(() => expect(canvas.getByTestId("page-view-select")).toHaveTextContent("tight"));
    await expect(canvas.getByRole("button", { name: /Back to the original/ })).toBeVisible();
  },
};

/**
 * Behind the arrow beside Save, what was changed becomes a version of its own, and the one it was changed in keeps
 * its layout. The arrow is there before the first change, so nothing moves with it; the keyboard goes there and comes back.
 */
export const KeepingTheOldVersionToo: Story = {
  args: { trees: withMine },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    const save = canvas.getByTestId("page-save");
    const arrow = canvas.getByRole("button", { name: "Other ways to save" });
    await expect(arrow).toBeDisabled();
    const place = () => [save, arrow].map((button) => button.getBoundingClientRect().left);
    const before = place();
    await userEvent.click(canvas.getByRole("button", { name: "Take off visits" }));
    await expect(save).toHaveTextContent("Save for me");
    await expect(place()).toEqual(before);
    save.focus();
    await userEvent.tab();
    await expect(arrow).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    const entry = await page().findByRole("menuitem", { name: /Save as a new version…/ });
    await expect(entry).toHaveTextContent(
      "“mine” keeps its layout. What you set in a widget changes in every version.",
    );
    await waitFor(() => expect(entry).toHaveFocus());
    // antd reads the key's code, which a typed "{Enter}" does not carry.
    await fireEvent.keyDown(entry, { key: "Enter", keyCode: 13 });
    const dialog = await page().findByRole("dialog");
    await userEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(arrow).toHaveFocus());
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("1 change, not saved yet.");

    await userEvent.click(arrow);
    await userEvent.click(await entryOf(/Save as a new version…/));
    const name = await page().findByTestId("view-name");
    await userEvent.clear(name);
    await userEvent.type(name, "empty{Enter}");
    const toast = await page().findByText("Saved the version “empty”");
    await waitFor(() => expect(toast).toBeVisible());
    await waitFor(() => expect(canvas.getByTestId("page-view-select")).toHaveTextContent("empty"));
    await expect(canvas.queryByRole("button", { name: "Take off visits" })).toBeNull();
  },
};

/** Without the permission, what changes a page is locked, each saying why under its name. */
export const WithoutPermission: Story = {
  args: { editLock: "permission" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: /Customize for me/ })).toBeDisabled();
    // The reason is in sight beside it — a disabled button takes no focus, so a tip would never be read.
    await expect(canvas.getByTestId("edit-lock-reason")).toHaveTextContent(
      "Your permissions do not include editing pages",
    );
    await expect(canvas.queryByTestId("edit-audience")).toBeNull();
    await userEvent.click(canvas.getByTestId("view-actions"));
    await expect(await page().findByTestId("view-save-as-reason")).toHaveTextContent(
      "Your permissions do not include editing pages",
    );
  },
};

/** What I had saved is refused by the page (doc/ADR/0019-security.md): it says so, and "Back to the original" is the one way out. */
export const MyVersionIsRefused: Story = {
  args: {
    trees: twoCounters({
      pages: { demo: { view: "mine", cells: { visits: { settings: { default: { on: {} } } } } } },
    }),
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByTestId("page-views")).toHaveTextContent("Showing Original page without your own version");
    await expect(canvas.getByTestId("edit-lock-reason")).toHaveTextContent(
      "Your own version of this page cannot be used. To change the page again, choose “Back to the original”.",
    );
    await userEvent.click(canvas.getByRole("button", { name: /Back to the original/ }));
    const question = await page().findByRole("dialog");
    await expect(question).toHaveTextContent("All of it is deleted, also what you saved under a name.");
    await userEvent.click(within(question).getByRole("button", { name: "Back to the original" }));
    await waitFor(() => expect(canvas.getByRole("button", { name: /Customize for me/ })).toBeEnabled());
    await expect(canvas.queryByTestId("page-original")).toBeNull();
  },
};

/** What I had saved on ANOTHER page is refused, and that locks this one, too: the way out is here, and leaves this page as it is. */
export const MyVersionOfAnotherPageIsRefused: Story = {
  args: {
    trees: twoCounters({
      pages: {
        demo: { view: "mine", templates: { mine: { engine: "list", cells: [] } } },
        orders: { cells: { visits: { settings: { default: { on: {} } } } } },
      },
    }),
    bar: { pageTitle: (name) => (name === "orders" ? "All orders" : undefined) },
  },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByTestId("edit-lock-reason")).toHaveTextContent(
      "What is stored for you on “All orders” cannot be used.",
    );
    await userEvent.click(canvas.getByRole("button", { name: /Delete what cannot be used/ }));
    const question = await page().findByRole("dialog");
    await userEvent.click(within(question).getByRole("button", { name: "Delete what cannot be used" }));
    await waitFor(() => expect(canvas.getByTestId("page-views")).toHaveTextContent(/Showing\s*mine/));
    await expect(canvas.getByRole("button", { name: /Customize for me/ })).toBeEnabled();
  },
};

/**
 * Inside a card: where one is, and the way back, on a line at the top of the window however far the page is scrolled —
 * the names as antd's Breadcrumb draws them. While the strip is scrolled away it says how many changes wait.
 */
export const InsideAWidget: Story = {
  args: { cards: true },
  decorators: tall,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for me/ }));
    await userEvent.click(canvas.getByRole("button", { name: "Edit content of team" }));
    const way = canvas.getByTestId("layout-way");
    await expect(way).toHaveFocus();
    await expect(within(way).getByTestId("layout-crumbs")).toHaveTextContent("The page/Team");
    await userEvent.click(canvas.getByRole("button", { name: "Take off orders" }));
    await expect(canvas.queryByTestId("layout-way-changes")).toBeNull();
    window.scrollTo(0, 500);
    await waitFor(() => expect(canvas.getByTestId("layout-way-changes")).toHaveTextContent("1 change, not saved yet."));
    await expect(Math.round(way.getBoundingClientRect().top)).toBe(0);
    // The keyboard goes from the line to the way back at once.
    way.focus();
    await userEvent.tab();
    await expect(canvas.getByRole("button", { name: "Back to The page" })).toHaveFocus();
    await userEvent.keyboard("{Enter}");
    await expect(canvas.queryByTestId("layout-way")).toBeNull();
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("1 change, not saved yet.");
    window.scrollTo(0, 0);
  },
};

/** Long names are cut, the short one beside them is not: the line has two rows at most, also with what waits to be saved. */
export const LongNamesInside: Story = {
  args: { cards: true, trees: longNames(), target: "base" },
  decorators: tall,
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    for (const card of ["team", "numbers", "details"])
      await userEvent.click(canvas.getByRole("button", { name: `Edit content of ${card}` }));
    await userEvent.click(canvas.getByRole("button", { name: "Take off last" }));
    window.scrollTo(0, 500);
    await waitFor(() => expect(canvas.getByTestId("layout-way-changes")).toBeVisible());
    await expect(canvas.getByTestId("layout-way").offsetHeight).toBeLessThan(90);
    const cut = canvas.getAllByTestId("layout-crumb").map((crumb) => {
      const name = crumb.querySelector(".ww-way-name") ?? crumb;
      return [crumb.title, name.scrollWidth > name.clientWidth];
    });
    await expect(cut).toEqual([
      ["The page", false],
      [LONG_NAME, true],
      [LONG_NAME, true],
    ]);
    await expect(canvas.getByRole("button", { name: `Back to ${LONG_NAME}` })).toHaveAttribute(
      "title",
      `Back to ${LONG_NAME}`,
    );
    window.scrollTo(0, 0);
  },
};

/** Four levels down the middle of the way is behind three dots; the keyboard opens them. */
export const DeepInsideWidgets: Story = {
  args: { cards: true, target: "base" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Customize for everyone/ }));
    for (const card of ["team", "numbers", "details"])
      await userEvent.click(canvas.getByRole("button", { name: `Edit content of ${card}` }));
    await expect(canvas.getAllByTestId("layout-crumb").map((name) => name.textContent)).toEqual([
      "The page",
      "Numbers",
      "Details",
    ]);
    canvas.getByRole("button", { name: "The levels between" }).focus();
    await userEvent.keyboard("{Enter}");
    const between = await page().findByTestId("layout-crumb-between");
    await waitFor(() => expect(between).toBeVisible());
    await userEvent.click(between);
    await expect(canvas.getByRole("button", { name: "Back to The page" })).toBeVisible();
  },
};
