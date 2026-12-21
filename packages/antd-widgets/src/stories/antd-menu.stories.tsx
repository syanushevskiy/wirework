import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fireEvent, userEvent, waitFor, within } from "storybook/test";
import { antdMenu } from "../widgets/antd-menu";
import { WidgetStory } from "./harness";
import { playground } from "./playground";

const meta = { title: "Widgets/antd-menu" } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Drag the line at the menu's edge, double click it; name and add items in `items`. */
export const Playground: Story = playground(antdMenu);

const items = [
  { key: "runs", label: "Runs", icon: "table", href: "/runs", group: "Work" },
  { key: "history", label: "History", icon: "list", href: "/history", group: "Work" },
  { key: "settings", label: "Settings", icon: "settings", href: "/settings" },
  { key: "about", label: "About" },
];

/** A story's own key in local storage, emptied before it: a story never sees what another left. */
const fresh = (stateKey: string) => {
  globalThis.localStorage.removeItem(`wirework:menu:${stateKey}`);
  return stateKey;
};

const menuStory = (stateKey: string, more: Record<string, unknown> = {}) => (
  <div style={{ height: 320, display: "flex" }}>
    <WidgetStory
      key={stateKey}
      definition={antdMenu}
      seed={{ demo: { page: "runs" } }}
      viewModel={{
        inputs: { selected: "demo.page" },
        on: {
          selected: [
            { set: "demo.page", from: "key" },
            { set: "demo.went", from: "href" },
          ],
        },
        label: "Pages",
        items,
        width: 240,
        minWidth: 160,
        maxWidth: 400,
        stateKey,
        ...more,
      }}
    />
  </div>
);

/** The pointer drags the line: down on it, moved to `x`, let go. */
async function drag(line: HTMLElement, to: number) {
  const from = line.getBoundingClientRect().left + 4;
  await fireEvent.pointerDown(line, { button: 0, clientX: from, pointerId: 1 });
  await fireEvent.pointerMove(line, { clientX: from + to, pointerId: 1 });
  await fireEvent.pointerUp(line, { clientX: from + to, pointerId: 1 });
}

/** The items, the current one, and a pick as the `selected` event with the item's key and address. */
export const Items: Story = {
  render: () => menuStory(fresh("story-items")),
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("navigation", { name: "Pages" });
    await expect(menu).toHaveAttribute("data-state", "open");
    await expect(menu).toHaveAttribute("data-width", "240");
    await expect(canvas.getByText("Work")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Runs" })).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Settings" })).not.toHaveAttribute("aria-current");
    await userEvent.click(canvas.getByRole("link", { name: "Settings" }));
    const store = canvas.getByTestId("story-store");
    await waitFor(() => expect(store).toHaveTextContent('"page": "settings"'));
    await expect(store).toHaveTextContent('"went": "/settings"');
    await expect(canvas.getByRole("link", { name: "Settings" })).toHaveAttribute("aria-current", "page");
    // An item without an address is picked too — it leads nowhere by itself.
    await userEvent.click(canvas.getByText("About"));
    await waitFor(() => expect(store).toHaveTextContent('"page": "about"'));
  },
};

/** The line is dragged: the menu follows between its least and its most, and the line says which ways it can go. */
export const Dragged: Story = {
  render: () => menuStory(fresh("story-dragged")),
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("navigation", { name: "Pages" });
    const line = canvas.getByRole("separator", { name: "Resize Pages" });
    await expect(line).toHaveAttribute("data-moves", "both");
    await drag(line, 60);
    await expect(menu).toHaveAttribute("data-width", "300");
    // Never past the most: the line then goes only one way.
    await drag(line, 500);
    await expect(menu).toHaveAttribute("data-width", "400");
    await expect(line).toHaveAttribute("data-moves", "narrower");
    await expect(line).toHaveAttribute("aria-valuenow", "400");
    await waitFor(() => expect(menu.getBoundingClientRect().width).toBe(400));
  },
};

/** Dragged narrower than its least the menu collapses to its icons; dragged back out it opens. */
export const CollapsesWhenDraggedTooFar: Story = {
  render: () => menuStory(fresh("story-collapse")),
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("navigation", { name: "Pages" });
    const line = canvas.getByRole("separator", { name: "Resize Pages" });
    // Down to the least: the menu is still open.
    await drag(line, -80);
    await expect(menu).toHaveAttribute("data-state", "open");
    await expect(menu).toHaveAttribute("data-width", "160");
    // A hand that trembles has not dragged anything.
    await drag(line, -2);
    await expect(menu).toHaveAttribute("data-state", "open");
    // Under the least: it collapses, and the line goes only wider.
    await drag(line, -10);
    await expect(menu).toHaveAttribute("data-state", "collapsed");
    await expect(line).toHaveAttribute("data-moves", "wider");
    await waitFor(() => expect(menu.getBoundingClientRect().width).toBe(56));
    // An item without an icon of its own is its first letter.
    await expect(within(menu).getByText("A", { exact: true })).toBeVisible();
    await drag(line, 200);
    await expect(menu).toHaveAttribute("data-state", "open");
    await expect(menu).toHaveAttribute("data-width", "256");
  },
};

/** A double click on the line collapses the menu, another opens it at the width it had; the arrow keys and Enter do the same. */
export const DoubleClickAndKeys: Story = {
  render: () => menuStory(fresh("story-double-click")),
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("navigation", { name: "Pages" });
    const line = canvas.getByRole("separator", { name: "Resize Pages" });
    await drag(line, 40);
    await userEvent.dblClick(line);
    await expect(menu).toHaveAttribute("data-state", "collapsed");
    await userEvent.dblClick(line);
    await expect(menu).toHaveAttribute("data-state", "open");
    await expect(menu).toHaveAttribute("data-width", "280");
    line.focus();
    await userEvent.keyboard("{ArrowRight}");
    await expect(menu).toHaveAttribute("data-width", "296");
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    await expect(menu).toHaveAttribute("data-width", "264");
    await userEvent.keyboard("{Enter}");
    await expect(menu).toHaveAttribute("data-state", "collapsed");
    await userEvent.keyboard("{Enter}");
    await expect(menu).toHaveAttribute("data-state", "open");
  },
};

/**
 * THE TOGGLE BUTTON: at the menu's top, it collapses the menu and opens it again at the width it had — what the
 * edge's double click does. Open, it is in view; collapsed, it is out of sight until the keyboard's focus is on it
 * (a real pointer's hover is the e2e suite's), and what it did is kept like any change of the edge.
 */
export const ToggleButton: Story = {
  render: () => menuStory(fresh("story-toggle")),
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("navigation", { name: "Pages" });
    const collapse = canvas.getByRole("button", { name: "Collapse Pages" });
    await expect(collapse).toHaveAttribute("aria-expanded", "true");
    await expect(getComputedStyle(collapse).opacity).toBe("1");
    await drag(canvas.getByRole("separator", { name: "Resize Pages" }), 40);
    await userEvent.click(collapse);
    await expect(menu).toHaveAttribute("data-state", "collapsed");
    await expect(globalThis.localStorage.getItem("wirework:menu:story-toggle")).toBe('{"width":280,"collapsed":true}');
    // Collapsed: the same button, named for what it does now — in the page, and in sight once the keyboard is on it.
    const open = canvas.getByRole("button", { name: "Open Pages" });
    await expect(open).toHaveAttribute("aria-expanded", "false");
    open.blur();
    await userEvent.tab();
    await waitFor(() => expect(open).toHaveFocus());
    await waitFor(() => expect(getComputedStyle(open).opacity).toBe("1"));
    await userEvent.keyboard("{Enter}");
    await expect(menu).toHaveAttribute("data-state", "open");
    await expect(menu).toHaveAttribute("data-width", "280");
  },
};

/** A menu told to have no toggle button (`toggleButton: false`) has none: its edge still collapses it. */
export const NoToggleButton: Story = {
  render: () => menuStory(fresh("story-no-toggle"), { toggleButton: false }),
  play: async ({ canvas }) => {
    await expect(canvas.queryByTestId("menu-toggle")).toBeNull();
    await userEvent.dblClick(canvas.getByRole("separator", { name: "Resize Pages" }));
    await expect(canvas.getByRole("navigation", { name: "Pages" })).toHaveAttribute("data-state", "collapsed");
  },
};

/** What local storage holds is how the menu appears: collapsed here, and opening at the width kept. */
export const StateKept: Story = {
  render: () => {
    globalThis.localStorage.setItem("wirework:menu:story-kept", '{"width":320,"collapsed":true}');
    return menuStory("story-kept");
  },
  play: async ({ canvas }) => {
    const menu = canvas.getByRole("navigation", { name: "Pages" });
    await expect(menu).toHaveAttribute("data-state", "collapsed");
    await userEvent.dblClick(canvas.getByRole("separator", { name: "Resize Pages" }));
    await expect(menu).toHaveAttribute("data-state", "open");
    await expect(menu).toHaveAttribute("data-width", "320");
    await expect(globalThis.localStorage.getItem("wirework:menu:story-kept")).toBe('{"width":320,"collapsed":false}');
  },
};

/** What is kept is read as data: nonsense is no state, and a width outside today's limits is brought inside them. */
export const StateFromElsewhere: Story = {
  render: () => {
    globalThis.localStorage.setItem("wirework:menu:story-elsewhere", '{"width":5000,"collapsed":false}');
    return menuStory("story-elsewhere");
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("navigation", { name: "Pages" })).toHaveAttribute("data-width", "400");
  },
};

/** The items from the store (the `items` port) win over the setting. */
export const ItemsFromTheStore: Story = {
  render: () => (
    <div style={{ height: 240, display: "flex" }}>
      <WidgetStory
        key="menu-items-port"
        definition={antdMenu}
        seed={{
          demo: {
            page: "b",
            items: [
              { key: "a", label: "Alpha" },
              { key: "b", label: "Beta" },
            ],
          },
        }}
        viewModel={{
          inputs: { selected: "demo.page", items: "demo.items" },
          label: "Sections",
          items,
          stateKey: fresh("story-port"),
        }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Beta")).toHaveAttribute("aria-current", "page");
    await expect(canvas.queryByText("Runs")).toBeNull();
  },
};

const withSubmenu = [
  { key: "home", label: "Home", icon: "home", href: "/" },
  {
    key: "reports",
    label: "Reports",
    icon: "file",
    children: [
      { key: "daily", label: "Daily", href: "/reports/daily" },
      { key: "weekly", label: "Weekly", href: "/reports/weekly" },
    ],
  },
];

/**
 * A SUBMENU: an item with items of its own. A press on it opens and closes it and picks nothing; its items are
 * picked like any other, and the submenu that holds the current item is open.
 */
export const Submenu: Story = {
  render: () => menuStory(fresh("story-submenu"), { items: withSubmenu }),
  play: async ({ canvas }) => {
    const store = canvas.getByTestId("story-store");
    // Closed at first: the current item ("runs" in the seed) is none of its own.
    await expect(canvas.queryByText("Daily")).toBeNull();
    await userEvent.click(canvas.getByText("Reports"));
    // (It opens with a motion: its items are there at once and seen a moment later.)
    const weekly = await canvas.findByText("Weekly");
    await waitFor(() => expect(weekly).toBeVisible());
    // Opening it picked nothing.
    await expect(store).toHaveTextContent('"page": "runs"');
    await userEvent.click(canvas.getByRole("link", { name: "Weekly" }));
    await waitFor(() => expect(store).toHaveTextContent('"page": "weekly"'));
    await expect(store).toHaveTextContent('"went": "/reports/weekly"');
    await expect(canvas.getByRole("link", { name: "Weekly" })).toHaveAttribute("aria-current", "page");
    // The user may close it, its item current or not.
    await userEvent.click(canvas.getByText("Reports"));
    // (The element found above: once hidden, it is no link a query by role would find.)
    await waitFor(() => expect(weekly).not.toBeVisible());
  },
};

const withNested = [
  { key: "home", label: "Home", icon: "home", href: "/" },
  {
    key: "reports",
    label: "Reports",
    icon: "file",
    children: [
      { key: "daily", label: "Daily", href: "/reports/daily" },
      {
        key: "archive",
        label: "Archive",
        children: [
          { key: "y2025", label: "2025", href: "/reports/archive/2025" },
          { key: "y2024", label: "2024", href: "/reports/archive/2024" },
        ],
      },
    ],
  },
];

/**
 * A SUBMENU INSIDE A SUBMENU: an item of a submenu with items of its own. It opens under its submenu, a press on
 * it picks nothing, and its items are picked like any other.
 */
export const NestedSubmenu: Story = {
  render: () => menuStory(fresh("story-nested"), { items: withNested }),
  play: async ({ canvas }) => {
    const store = canvas.getByTestId("story-store");
    await userEvent.click(canvas.getByText("Reports"));
    const archive = await canvas.findByText("Archive");
    await waitFor(() => expect(archive).toBeVisible());
    // The submenu inside is closed until it is pressed itself.
    await expect(canvas.queryByText("2025")).toBeNull();
    await userEvent.click(archive);
    const year = await canvas.findByRole("link", { name: "2025" });
    await waitFor(() => expect(year).toBeVisible());
    await expect(store).toHaveTextContent('"page": "runs"');
    await userEvent.click(year);
    await waitFor(() => expect(store).toHaveTextContent('"page": "y2025"'));
    await expect(store).toHaveTextContent('"went": "/reports/archive/2025"');
    await expect(year).toHaveAttribute("aria-current", "page");
    // Closing the outer one puts the inner one out of sight with it.
    await userEvent.click(canvas.getByText("Reports"));
    await waitFor(() => expect(year).not.toBeVisible());
  },
};

/** Every submenu that leads to the current item is open when the menu appears. */
export const NestedSubmenuOfTheCurrentItem: Story = {
  render: () => (
    <div style={{ height: 320, display: "flex" }}>
      <WidgetStory
        key="menu-nested-current"
        definition={antdMenu}
        seed={{ demo: { page: "y2024" } }}
        viewModel={{
          inputs: { selected: "demo.page" },
          label: "Pages",
          items: withNested,
          stateKey: fresh("story-nested-current"),
        }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const year = await canvas.findByRole("link", { name: "2024" });
    await waitFor(() => expect(year).toBeVisible());
    await expect(year).toHaveAttribute("aria-current", "page");
    await expect(canvas.getByRole("link", { name: "Daily" })).toBeVisible();
  },
};

/**
 * A DISABLED item is shown and not used: greyed out, no link, and a press on it picks nothing. Who gets an item
 * disabled — or does not get it at all — is the host's to say: it gives the menu the items of the user.
 */
export const DisabledItem: Story = {
  render: () =>
    menuStory(fresh("story-disabled"), {
      items: [
        { key: "runs", label: "Runs", icon: "table", href: "/runs" },
        { key: "audit", label: "Audit", icon: "file", href: "/audit", disabled: true },
      ],
    }),
  play: async ({ canvas }) => {
    const store = canvas.getByTestId("story-store");
    const audit = canvas.getByText("Audit");
    await expect(audit).toHaveAttribute("data-disabled", "true");
    // No link: nothing a modifier could open in another tab.
    await expect(canvas.queryByRole("link", { name: "Audit" })).toBeNull();
    await expect(audit.closest("[role='menuitem']")).toHaveAttribute("aria-disabled", "true");
    await userEvent.click(audit, { pointerEventsCheck: 0 });
    await expect(store).toHaveTextContent('"page": "runs"');
    await expect(store).not.toHaveTextContent("went");
  },
};

/** A submenu whose item is the current one is open when the menu appears. */
export const SubmenuOfTheCurrentItem: Story = {
  render: () => (
    <div style={{ height: 320, display: "flex" }}>
      <WidgetStory
        key="menu-submenu-current"
        definition={antdMenu}
        seed={{ demo: { page: "daily" } }}
        viewModel={{
          inputs: { selected: "demo.page" },
          label: "Pages",
          items: withSubmenu,
          stateKey: fresh("story-submenu-current"),
        }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const daily = await canvas.findByRole("link", { name: "Daily" });
    await waitFor(() => expect(daily).toBeVisible());
    await expect(daily).toHaveAttribute("aria-current", "page");
  },
};
