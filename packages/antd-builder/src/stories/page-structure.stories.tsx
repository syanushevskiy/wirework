import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, fn, waitFor, within } from "storybook/test";
import {
  DEFAULT_BUILDER_NAMING,
  usePageEditing,
  usePageStructure,
  usePageToolbar,
  type Commit,
  type EditableTrees,
} from "@wirework/builder";
import { CustomizeBar } from "../customize-bar";
import { PageStructure } from "../page-structure";
import { actions, counter, layoutEngines, registryWith, treesWithViews } from "../__tests__/fixtures";

interface Args {
  onCommit: (change: unknown) => void;
}

const registry = registryWith(counter);
const engines = layoutEngines();
const noActions = actions();

/** The bar and the page on live hooks, the shared page edited: a commit lands in local state, as it would in a store. */
function Customized({ onCommit }: Args) {
  const [trees, setTrees] = useState<EditableTrees>(treesWithViews);
  const commit: Commit = (change) => {
    onCommit(change);
    setTrees((current) => ({ ...current, ...change }));
  };
  const editing = usePageEditing({
    commit,
    canEdit: true,
    registry,
    layoutEngines: engines,
    actions: noActions,
    page: "demo",
    target: "base",
    trees,
    naming: DEFAULT_BUILDER_NAMING,
  });
  const structure = usePageStructure(editing);
  const toolbar = usePageToolbar({
    page: "demo",
    engines: ["list"],
    engine: "list",
    engineLock: "configured",
    onSelectEngine: () => undefined,
    editing: editing.editing,
    pendingChanges: structure.pendingChanges,
    editLock: undefined,
    onEdit: structure.edit,
    onSave: structure.save,
    onCancel: editing.cancel,
    overlay: false,
    overlayLock: undefined,
    onToggleOverlay: () => undefined,
    target: "base",
  });
  return (
    <>
      <CustomizeBar toolbar={toolbar} structure={structure} />
      <PageStructure structure={structure}>
        <p>The page: {editing.cells.length} cell(s)</p>
      </PageStructure>
    </>
  );
}

/** The page's structure as text: what Edit layout opens on, with Copy and Edit by drag and drop in the banner. */
const meta = {
  title: "Builder/PageStructure",
  args: { onCommit: fn() },
  render: (args) => <Customized {...args} />,
} satisfies Meta<Args>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Edit layout shows the structure in the page's place; Edit by drag and drop shows the page, still being edited. */
export const OpensOnTheStructure: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Edit layout/ }));
    const text = await canvas.findByRole("textbox", { name: "The page's structure" });
    await expect(text).toHaveTextContent('"widget": "counter"');
    await expect(canvas.getByText(/The page:/)).not.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: /Edit by drag and drop/ }));
    await expect(canvas.getByText("The page: 1 cell(s)")).toBeVisible();
    await expect(canvas.queryByRole("textbox")).toBeNull();
    await expect(canvas.getByRole("button", { name: /Edit as text/ })).toBeVisible();
  },
};

/** A text the page cannot take says why under the banner's buttons, and Save waits until it is put right. */
export const ATextWithAProblem: Story = {
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: /Edit layout/ }));
    const text = await canvas.findByRole("textbox", { name: "The page's structure" });
    await userEvent.click(text);
    await userEvent.keyboard("x");
    await waitFor(() =>
      expect(canvas.getByTestId("page-structure-problem")).toHaveTextContent("The text is not valid JSON"),
    );
    await expect(canvas.getByTestId("page-save")).toBeDisabled();
    await expect(canvas.getByTestId("pending-changes")).toHaveTextContent("1 unsaved change");
    await userEvent.click(canvas.getByRole("button", { name: /Edit by drag and drop/ }));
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
