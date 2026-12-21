import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import { Switch } from "antd";
import { implementContract } from "@wirework/react";
import { WidgetStory, tableConformance } from "@wirework/antd-widgets/stories";
import { gridTableContract } from "../contract";
import { createAgGridTable } from "../grid/ag-grid-table";
import { AG_GRID_TABLE_TYPE } from "../index";
import type { MenuFilterProps } from "../options";

/** A dropdown opens in a portal outside the story's canvas. */
const page = () => within(document.body);

/** A filter of the host's own for the filters menu: one switch, as the demo's is. */
function CoreOnly({ choice, choose }: MenuFilterProps) {
  const chosen = choice.filterIn["owner.team"] ?? [];
  return (
    <Switch
      size="small"
      aria-label="Only the Core team"
      checked={chosen.length === 1 && chosen[0] === "Core"}
      onChange={(on) => choose("owner.team", { kind: "values", values: on ? ["Core"] : [] })}
    />
  );
}

/** The widget with its component in the bundle — a story shows it at once; a page loads it when it is shown. */
const gridTable = implementContract(gridTableContract, {
  type: AG_GRID_TABLE_TYPE,
  component: createAgGridTable({ filters: { "core-only": CoreOnly } }),
});

const rows = [
  { id: "1", name: "Nightly", owner: { team: "Core" }, status: "Success" },
  { id: "2", name: "Smoke", owner: { team: "Web" }, status: "Failed" },
  { id: "3", name: "Regression", owner: { team: "Core" }, status: "Success" },
];

/** Columns as a loader derives them: what each header filters by, and which the server sorts by. */
const columns = [
  { title: "#", property: "id", sortable: true },
  { title: "Name", property: "name", filter: { kind: "text" }, sortable: true },
  { title: "Team", property: "owner.team" },
  {
    title: "Status",
    property: "status",
    cell: { kind: "tag", tones: { Success: "success", Failed: "danger" } },
    filter: { kind: "values", options: [{ value: "Success" }, { value: "Failed" }] },
  },
];

const inputs = {
  rows: "demo.rows",
  total: "demo.total",
  filterIn: "demo.filterIn",
  filterLike: "demo.filterLike",
  orderBy: "demo.orderBy",
};

/** The wiring a page gives the grid: what the headers and the menus choose goes to the store. */
const reactions = {
  "row-selected": [{ set: "demo.selected", from: "key" }],
  "filter-changed": [
    { set: "demo.filterIn", from: "filterIn" },
    { set: "demo.filterLike", from: "filterLike" },
  ],
  "sort-changed": [{ set: "demo.orderBy", from: "orderBy" }],
  more: [{ set: "demo.asked", from: "offset" }],
};

const filtersMenu = [
  { name: "text", params: { id: "name", label: "Run" } },
  { name: "core-only", params: { label: "Team", properties: ["owner.team"] } },
];

const meta = {
  title: "Widgets/ag-grid-table",
  render: () => (
    <WidgetStory
      key="grid"
      definition={gridTable}
      seed={{ demo: { rows, total: 3 } }}
      viewModel={{ inputs, on: reactions, columns, filtersMenu, height: 280 }}
    />
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// What the `table` contract promises of ANY table and does not say through a `tr`: it announces itself, and says
// the page's words where it has no rows.
const conformance = tableConformance(gridTable);
export const LoadsOnAppearance: Story = conformance.LoadsOnAppearance;
export const BoundToEmptyPath: Story = conformance.BoundToEmptyPath;

/** Rows from the store in the columns given: a cell says its property and its kind, the line under them how many there are. */
export const Rows: Story = {
  play: async ({ canvas }) => {
    await expect(await canvas.findByRole("columnheader", { name: "Name" })).toBeVisible();
    await expect(canvas.getByRole("columnheader", { name: "Status" })).toBeVisible();
    const failed = await canvas.findByText("Failed");
    await expect(failed.closest("[data-property]")).toHaveAttribute("data-property", "status");
    await expect(failed.closest("[data-property]")).toHaveAttribute("data-cell", "tag");
    await expect(canvas.getByText("Smoke").closest("[role='row']")).toHaveAttribute("row-id", "2");
    await expect(canvas.getByTestId("infinite-table-status")).toHaveTextContent("3 of 3");
    await expect(canvas.getByTestId("ag-grid-table")).toHaveAttribute("data-held", "3");
  },
};

/**
 * ROWS ON THEIR WAY (`loadingText`): a windowed list holds rows 500–502 of two thousand and stands at its top — every
 * place in view says that its row is loading, in a row across the grid, and none is taken for a row of the list.
 */
export const LoadingRows: Story = {
  render: () => (
    <WidgetStory
      key="grid-loading-rows"
      definition={gridTable}
      seed={{ demo: { rows, total: 2000, offset: 500 } }}
      viewModel={{
        inputs: { ...inputs, offset: "demo.offset" },
        columns,
        height: 280,
        windowed: true,
        loadingText: "Fetching rows…",
      }}
    />
  ),
  play: async ({ canvas }) => {
    const places = await canvas.findAllByTestId("table-loading-row");
    await expect(places[0]).toHaveTextContent("Fetching rows…");
    await expect(places[0]).toBeVisible();
    expect(places.length).toBeGreaterThan(5);
    // As tall as a row: nothing moves when the rows arrive.
    await expect((places[0] as HTMLElement).closest("[role='row']")).toHaveStyle({ height: "32px" });
    expect(canvas.queryByText("Nightly")).toBeNull();
    await expect(canvas.getByTestId("infinite-table-status")).toHaveTextContent("2000 rows");
  },
};

/** Without a text (`loadingText: ""`) the places of rows on their way are blank. */
export const LoadingRowsBlank: Story = {
  render: () => (
    <WidgetStory
      key="grid-loading-rows-blank"
      definition={gridTable}
      seed={{ demo: { rows, total: 2000, offset: 500 } }}
      viewModel={{
        inputs: { ...inputs, offset: "demo.offset" },
        columns,
        height: 280,
        windowed: true,
        loadingText: "",
      }}
    />
  ),
  play: async ({ canvas }) => {
    const places = await canvas.findAllByTestId("table-loading-row");
    await expect(places[0]).toBeEmptyDOMElement();
  },
};

/**
 * ROW SELECTION and the standard buttons, as every table has them (doc/ADR/0031-row-selection-and-bulk-actions.md):
 * a checkbox at the start of every row and one in the header for the rows held, the keys in the store, a bulk action
 * in the bar and an icon in the row — and neither a checkbox nor a button opens the row.
 */
export const RowSelection: Story = {
  render: () => (
    <WidgetStory
      key="grid-row-selection"
      definition={gridTable}
      seed={{ demo: { rows, total: 3 } }}
      viewModel={{
        inputs: { ...inputs, selectedKeys: "demo.checked" },
        on: { ...reactions, "row-action": [{ set: "demo.acted" }], "toolbar-action": [{ set: "demo.bulk" }] },
        columns,
        height: 280,
        rowSelection: "multiple",
        rowActions: [{ name: "button", params: { id: "approve", label: "Approve", icon: "check", pinned: true } }],
        toolbar: [{ name: "button", params: { id: "archive", label: "Archive", needsSelection: true } }],
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    const archive = await canvas.findByRole("button", { name: "Archive" });
    await expect(archive).toBeDisabled();
    await userEvent.click(await canvas.findByRole("checkbox", { name: "Select row 2" }));
    await expect(canvas.getByTestId("table-selection")).toHaveTextContent("1 selected");
    await waitFor(() => expect(store).toHaveTextContent(/"checked": \[\s*"2"\s*\]/));
    // Every cell of a selected row says so: the grid's row is several elements, each tinted.
    await expect(canvas.getByText("Smoke").closest("[data-property]")).toHaveAttribute("data-row-selected", "true");
    await expect(store).not.toHaveTextContent('"selected"');

    await userEvent.click(canvas.getByRole("checkbox", { name: "Select all rows" }));
    await expect(canvas.getByTestId("table-selection")).toHaveTextContent("3 selected");
    await userEvent.click(archive);
    await waitFor(() => expect(store).toHaveTextContent('"id": "archive"'));
    await expect(store).toHaveTextContent(/"keys": \[\s*"2",\s*"1",\s*"3"\s*\]/);

    await userEvent.click(canvas.getAllByRole("button", { name: "Approve" })[0] as HTMLElement);
    await waitFor(() => expect(store).toHaveTextContent('"id": "approve"'));
    await expect(store).not.toHaveTextContent('"selected"');
    await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
    await expect(canvas.getByTestId("table-selection")).toHaveAttribute("data-count", "0");
  },
};

/** A click on a row tells the page which — and so does Enter on one of its cells: the grid's cells hold the focus. */
export const RowSelected: Story = {
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByText("Smoke"));
    const store = canvas.getByTestId("story-store");
    await expect(store).toHaveTextContent('"selected": "2"');
    (canvas.getByText("Nightly").closest("[role='gridcell']") as HTMLElement).focus();
    await userEvent.keyboard("{Enter}");
    await expect(store).toHaveTextContent('"selected": "1"');
  },
};

/** A values filter lives in its column header: pick a value — at once the whole choice reaches the store under the request's own name. */
export const HeaderFilter: Story = {
  play: async ({ canvas, userEvent }) => {
    const header = await canvas.findByRole("columnheader", { name: "Status" });
    await expect(within(header).getByRole("img", { name: "filter" })).toBeVisible();
    await userEvent.click(within(header).getByRole("button"));
    const values = within(await page().findByRole("group", { name: "Values of Status" }));
    await userEvent.click(values.getByRole("combobox"));
    await userEvent.click(await page().findByTitle("Failed"));
    const store = canvas.getByTestId("story-store");
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": { "status": [ "Failed" ] }'));
    // The box is not the header: nothing pressed in it sorted the column.
    await expect(store).not.toHaveTextContent('"orderBy"');
    await userEvent.click(values.getByRole("button", { name: "Done" }));
  },
};

/** A text filter is a SEARCH icon: the text reaches the store as it is typed, once typing pauses; Reset clears it, Done closes. */
export const HeaderSearch: Story = {
  play: async ({ canvas, userEvent }) => {
    const header = await canvas.findByRole("columnheader", { name: "Name" });
    await expect(within(header).getByRole("img", { name: "search" })).toBeVisible();
    // A column without a filter has no trigger at all.
    await expect(within(canvas.getByRole("columnheader", { name: "Team" })).queryByRole("button")).toBeNull();
    await userEvent.click(within(header).getByRole("button"));
    const box = await page().findByRole("textbox", { name: "Search Name" });
    const store = canvas.getByTestId("story-store");
    await userEvent.type(box, "smo");
    await waitFor(() => expect(store).toHaveTextContent('"filterLike": { "name": "smo" }'));
    await expect(box).toBeVisible();
    await userEvent.click(page().getByRole("button", { name: "Reset" }));
    await expect(store).toHaveTextContent('"filterLike": {}');
    await userEvent.click(page().getByRole("button", { name: "Done" }));
    await waitFor(() => expect(box).not.toBeVisible());
  },
};

/** A sortable header sorts on a click — ascending, descending, then not at all — and says the order to a screen reader. */
export const HeaderSort: Story = {
  play: async ({ canvas, userEvent }) => {
    const header = await canvas.findByRole("columnheader", { name: "Name" });
    const store = canvas.getByTestId("story-store");
    await expect(header).toHaveAttribute("aria-sort", "none");
    await userEvent.click(within(header).getByText("Name"));
    await expect(store).toHaveTextContent('"orderBy": { "name": "ASC" }');
    await waitFor(() => expect(header).toHaveAttribute("aria-sort", "ascending"));
    await userEvent.click(within(header).getByText("Name"));
    await expect(store).toHaveTextContent('"orderBy": { "name": "DESC" }');
    await userEvent.click(within(header).getByText("Name"));
    await expect(store).toHaveTextContent('"orderBy": {}');
    // A column the server does not sort by is not clicked into an order.
    await userEvent.click(within(canvas.getByRole("columnheader", { name: "Team" })).getByText("Team"));
    await expect(store).toHaveTextContent('"orderBy": {}');
  },
};

/**
 * The FILTERS MENU: filters that are not a column's, behind a button that
 * says how many of them are filtering — a standard one (a text) and one the
 * host registered (a switch). Reset clears the menu's own.
 */
export const FiltersMenu: Story = {
  play: async ({ canvas, userEvent }) => {
    const button = await canvas.findByRole("button", { name: "Filters" });
    await expect(button).toHaveAttribute("data-count", "0");
    await userEvent.click(button);
    const menu = within(await page().findByTestId("table-filters-menu"));
    const store = canvas.getByTestId("story-store");
    await userEvent.click(menu.getByRole("switch", { name: "Only the Core team" }));
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": { "owner.team": [ "Core" ] }'));
    await expect(button).toHaveAttribute("data-count", "1");
    await userEvent.type(menu.getByRole("searchbox", { name: "Filter Run" }), "night{Enter}");
    await waitFor(() => expect(store).toHaveTextContent('"filterLike": { "name": "night" }'));
    await expect(button).toHaveAttribute("data-count", "2");
    await userEvent.click(page().getByTestId("table-filters-reset"));
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": {}'));
    await expect(store).toHaveTextContent('"filterLike": {}');
    await expect(button).toHaveAttribute("data-count", "0");
  },
};

/** A list that appends: fewer rows held than the server has, and its end in view — `more` goes out with where the next begin. */
export const AsksForMore: Story = {
  render: () => (
    <WidgetStory
      key="more"
      definition={gridTable}
      seed={{ demo: { rows, total: 10 } }}
      viewModel={{ inputs, on: reactions, columns, height: 280 }}
    />
  ),
  play: async ({ canvas }) => {
    await waitFor(() => expect(canvas.getByTestId("story-store")).toHaveTextContent('"asked": 3'));
    await expect(canvas.getByTestId("infinite-table-status")).toHaveTextContent("3 of 10");
  },
};
