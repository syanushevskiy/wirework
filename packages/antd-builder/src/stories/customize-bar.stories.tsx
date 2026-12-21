import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import {
  usePageToolbar,
  usePageViews,
  type Commit,
  type EditableTrees,
  type EditLock,
  type EditTarget,
} from "@wirework/builder";
import { CustomizeBar } from "../customize-bar";
import { counter, layoutEngines, registryWith, treesWithViews } from "../__tests__/fixtures";

type Args = {
  editLock: EditLock | undefined;
  target: EditTarget;
  shown: string;
  editing: boolean;
  pendingChanges: number;
  knownRoles: readonly string[];
  onCommit: (change: unknown) => void;
  onEdit: () => void;
  onSave: () => void;
  onCancel: () => void;
  onToggleOverlay: (on: boolean) => void;
  onSelectRole: (role: string | undefined) => void;
};

/** The bar on live hooks: a commit lands in local state, so the views follow it as they would a store. */
function Bar(args: Args) {
  const [trees, setTrees] = useState<EditableTrees>(treesWithViews);
  const [view, setView] = useState(args.shown);
  const commit: Commit = (change) => {
    args.onCommit(change);
    setTrees((current) => ({ ...current, ...change }));
    if ("userViewModels" in change) setView(change.userViewModels.pages?.["demo"]?.view ?? "default");
  };
  const toolbar = usePageToolbar({
    page: "demo",
    engines: ["react-grid-layout"],
    engine: "react-grid-layout",
    engineLock: "configured",
    onSelectEngine: () => undefined,
    editing: args.editing,
    pendingChanges: args.pendingChanges,
    editLock: args.editLock,
    onEdit: args.onEdit,
    onSave: args.onSave,
    onCancel: args.onCancel,
    overlay: args.target === "user",
    overlayLock: undefined,
    onToggleOverlay: args.onToggleOverlay,
    target: args.target,
    knownRoles: args.knownRoles,
    onSelectRole: args.onSelectRole,
  });
  const views = usePageViews({
    commit,
    editLock: args.editLock,
    registry: registryWith(counter),
    layoutEngines: layoutEngines(),
    page: "demo",
    trees,
    target: args.target,
    shown: view,
    cancelEditing: () => undefined,
  });
  return <CustomizeBar toolbar={toolbar} views={views} />;
}

/** The page's customization in one bar: the view and its kind, who it is for, Edit layout — and the banner while editing. */
const meta = {
  title: "Builder/CustomizeBar",
  args: {
    editLock: undefined,
    target: "user",
    shown: "mine",
    editing: false,
    pendingChanges: 0,
    knownRoles: ["qa", "admin"],
    onCommit: fn(),
    onEdit: fn(),
    onSave: fn(),
    onCancel: fn(),
    onToggleOverlay: fn(),
    onSelectRole: fn(),
  },
  argTypes: {
    editLock: { control: "select", options: [undefined, "permission", "loading"] },
    target: { control: "select", options: ["user", "base"] },
  },
  render: (args) => <Bar {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

const page = () => within(document.body);

/** Read left to right: the view with its kind, "Customizing for: Only me", Edit layout. */
export const Viewing: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByTestId("page-view-kind")).toHaveTextContent("Personal");
    await expect(canvas.getByTestId("edit-audience")).toHaveTextContent("Only me");
    await userEvent.click(canvas.getByRole("button", { name: /Edit layout/ }));
    await expect(args.onEdit).toHaveBeenCalled();
  },
};

/** "Customizing for" lists what each audience means; a role chosen goes to the host's role choice. */
export const ChoosingTheAudience: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByTestId("edit-audience"));
    const hint = await page().findByText("The shared page everybody starts from");
    // (The list opens with a motion: there at once, seen a moment later.)
    await waitFor(() => expect(hint).toBeVisible());
    await userEvent.click(page().getByTitle("Role: admin"));
    await expect(args.onSelectRole).toHaveBeenCalledWith("admin");
  },
};

/** While editing: the banner says what and for whom; with changes unsaved, Discard asks first. */
export const EditingAsksBeforeDiscarding: Story = {
  args: { editing: true, pendingChanges: 2 },
  play: async ({ canvas, userEvent, args }) => {
    const banner = canvas.getByTestId("edit-banner");
    await expect(banner).toHaveTextContent("Editing “mine” Personal · seen by Only me");
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("2 unsaved changes");
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    const question = await page().findByRole("dialog");
    await expect(question).toHaveTextContent("Discard 2 unsaved changes?");
    await userEvent.click(within(question).getByRole("button", { name: "Keep editing" }));
    await expect(args.onCancel).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Discard" }));
    await userEvent.click(within(await page().findByRole("dialog")).getByRole("button", { name: "Discard changes" }));
    await waitFor(() => expect(args.onCancel).toHaveBeenCalled());
  },
};

/** Save as opens a dialog that says who the view is for; saved, a toast says so and the new view is shown. */
export const SavingAsANewView: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByTestId("view-actions"));
    await userEvent.click(await page().findByText("Save as a new view…"));
    const dialog = await page().findByRole("dialog");
    await expect(within(dialog).getByTestId("view-audience")).toHaveTextContent("Saved for: Only me");
    const name = within(dialog).getByTestId("view-name");
    await userEvent.clear(name);
    await userEvent.type(name, "tight{Enter}");
    const toast = await page().findByText("Saved the view “tight”");
    await waitFor(() => expect(toast).toBeVisible());
    await waitFor(() => expect(canvas.getByTestId("page-view-select")).toHaveTextContent("tight"));
  },
};

/** Without the permission, what changes a page is in the menu, locked, each saying why under its name. */
export const WithoutPermission: Story = {
  args: { editLock: "permission" },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("button", { name: /Edit layout/ })).toBeDisabled();
    // The reason is in sight beside it — a disabled button takes no focus, so a tip would never be read.
    await expect(canvas.getByTestId("edit-lock-reason")).toHaveTextContent(
      "Your permissions do not include editing pages",
    );
    await expect(canvas.getByText("Showing as")).toBeVisible();
    await userEvent.click(canvas.getByTestId("view-actions"));
    await expect(await page().findByTestId("view-save-as-reason")).toHaveTextContent(
      "Your permissions do not include editing pages",
    );
  },
};
