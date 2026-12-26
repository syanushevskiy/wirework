import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { Button, Tag, Tooltip } from "antd";
import { expect, fireEvent, waitFor, within } from "storybook/test";
import { COLUMN_SLIDE } from "../column-slide";
import { antdTable, createAntdTable } from "../widgets/antd-table";
import { cutBoxOf } from "../hooks/use-cell-tip";
import type { TableRowActionProps } from "../hooks/use-row-actions";
import type { TableCellProps } from "../hooks/use-table-cell";
import type { TableToolbarItemProps } from "../hooks/use-table-toolbar";
import { tableConformance } from "./conformance";
import { WidgetStory } from "./harness";
import { playground } from "./playground";

const rows = [
  { id: "1", name: "Nightly", owner: { team: "Core" }, status: "Success", message: "" },
  { id: "2", name: "Smoke", owner: { team: "Web" }, status: "Failed", message: "Timed out after 30 s" },
  { id: "3", name: "Regression", owner: { team: "Core" }, status: "Success", message: "" },
];

/** Columns with CELLS: links to the run (slots select row properties) and a tag per status. */
const cellColumns = [
  { title: "#", property: "id", cell: { kind: "link", to: "/demo/runs/{id}" } },
  { title: "Name", property: "name", cell: { kind: "link", to: "/demo/runs/{id}" } },
  { title: "Team", property: "owner.team" },
  { title: "Status", property: "status", cell: { kind: "tag", tones: { Success: "success", Failed: "danger" } } },
];

const meta = {
  title: "Widgets/antd-table",
  render: () => (
    // Click a row: `row-selected` in Actions; the reaction stores its key.
    <WidgetStory
      key="columns"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        on: { "row-selected": [{ set: "demo.selected", from: "key" }] },
        columns: [
          { title: "Name", property: "name" },
          { title: "Team", property: "owner.team" },
          { title: "Status", property: "status" },
        ],
      }}
    />
  ),
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Rows, columns and `loading` are DATA: edit the rows, add a column, flip
 * loading — what a host's loader would write. `columns` exists twice on
 * purpose: the setting, and the port that wins over it when it holds columns.
 */
export const Playground: Story = playground(antdTable, {
  seed: { demo: { rows } },
  viewModel: {
    inputs: { rows: "demo.rows" },
    on: {
      "row-selected": [{ set: "demo.selected", from: "key" }],
      "link-clicked": [{ set: "demo.followed", from: "href" }],
    },
    columns: cellColumns,
  },
});

// The `table` contract's conformance set.
const conformance = tableConformance(antdTable);
export const Rows: Story = conformance.Rows;
export const RowSelected: Story = conformance.RowSelected;
export const LoadsOnAppearance: Story = conformance.LoadsOnAppearance;
export const BoundToEmptyPath: Story = conformance.BoundToEmptyPath;

/** What a loader writes, step by step: the buttons under the table are the loader. */
const LOADER_STEPS: { label: string; data: Record<string, unknown> }[] = [
  { label: "The load begins", data: { "demo.loading": true } },
  { label: "The first rows arrive", data: { "demo.loading": false, "demo.rows": rows } },
  { label: "A filter asks again", data: { "demo.loading": true, "demo.rows": rows } },
  { label: "The filtered rows arrive", data: { "demo.loading": false, "demo.rows": rows.slice(0, 1) } },
];

function LoadedStepByStep() {
  const [step, setStep] = useState(-1);
  return (
    <>
      <WidgetStory
        key="loading-first"
        definition={antdTable}
        // Before the loader's first word the store holds what stores start with: no rows, not loading.
        data={LOADER_STEPS[step]?.data ?? { "demo.loading": false, "demo.rows": [] }}
        viewModel={{
          inputs: { rows: "demo.rows", loading: "demo.loading" },
          columns: [
            { title: "Name", property: "name" },
            { title: "Status", property: "status" },
          ],
          loadingIndicator: "first",
        }}
      />
      {LOADER_STEPS.map(({ label }, index) => (
        <Button key={label} size="small" disabled={index !== step + 1} onClick={() => setStep(index)}>
          {label}
        </Button>
      ))}
    </>
  );
}

/**
 * `loadingIndicator: "first"`: the table shows that it is loading only until
 * its FIRST answer — from the moment it appears, never saying "No rows" of a
 * list it was not told about yet. A later fetch (a filter, a sort, Reload)
 * shows nothing: the rows held stay in view until the new ones replace them.
 */
export const LoadingOnlyAtFirst: Story = {
  render: () => <LoadedStepByStep />,
  play: async ({ canvas, userEvent }) => {
    const table = canvas.getByTestId("antd-table");
    const spinning = () => table.querySelector(".ant-spin-spinning") !== null;
    // Before the loader said anything: waiting, not empty.
    await expect(table).toHaveAttribute("data-waiting", "true");
    await expect(spinning()).toBe(true);
    await expect(canvas.queryByText("No rows")).toBeNull();
    await userEvent.click(canvas.getByRole("button", { name: "The load begins" }));
    await expect(spinning()).toBe(true);
    await userEvent.click(canvas.getByRole("button", { name: "The first rows arrive" }));
    await expect(canvas.findByText("Nightly")).resolves.toBeVisible();
    await waitFor(() => expect(spinning()).toBe(false));
    await expect(table).toHaveAttribute("data-waiting", "false");
    // The next fetch: loading, and nothing shown of it — the rows stay.
    await userEvent.click(canvas.getByRole("button", { name: "A filter asks again" }));
    await expect(table).toHaveAttribute("data-loading", "true");
    await expect(spinning()).toBe(false);
    await expect(canvas.getByText("Regression")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "The filtered rows arrive" }));
    await waitFor(() => expect(canvas.queryByText("Regression")).toBeNull());
    await expect(spinning()).toBe(false);
  },
};

/**
 * Cells: `#` and Name are links to the run, Status a tag in a tone. A plain
 * click on a link emits `link-clicked` with the address — and NOT
 * `row-selected`: the store gets `followed`, never `selected`.
 */
export const Cells: Story = {
  render: () => (
    <WidgetStory
      key="cells"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        on: {
          "row-selected": [{ set: "demo.selected", from: "key" }],
          "link-clicked": [{ set: "demo.followed", from: "href" }],
        },
        columns: cellColumns,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole("link", { name: "Smoke" });
    await expect(link).toHaveAttribute("href", "/demo/runs/2");
    await expect(canvas.getByText("Failed")).toHaveAttribute("data-tone", "danger");
    await userEvent.click(link);
    await expect(canvas.getByTestId("story-store")).toHaveTextContent('"followed": "/demo/runs/2"');
    await expect(canvas.getByTestId("story-store")).not.toHaveTextContent("selected");
  },
};

/** A renderer the HOST registers: the status tag with the failure's message in a tooltip — two row properties, which no predefined kind offers. */
function StatusWithMessage({ text, row }: TableCellProps) {
  const tag = <Tag color={text === "Failed" ? "error" : "success"}>{text}</Tag>;
  return typeof row["message"] === "string" && row["message"] !== "" ? (
    <Tooltip title={row["message"]}>{tag}</Tooltip>
  ) : (
    tag
  );
}

/** A renderer that ACTS: a button next to the value. The button owns its click — the row is not selected by it. */
function WithButton({ text }: TableCellProps) {
  return (
    <>
      {text} <Button size="small">Copy</Button>
    </>
  );
}

/** Custom cells: the host's own table offers renderers by name; a column selects one. An unknown name shows the text. */
export const CustomCell: Story = {
  render: () => (
    <WidgetStory
      key="custom"
      definition={createAntdTable({ cells: { "status-with-message": StatusWithMessage, "with-button": WithButton } })}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        on: { "row-selected": [{ set: "demo.selected", from: "key" }] },
        columns: [
          { title: "Name", property: "name" },
          { title: "Id", property: "id", cell: { kind: "custom", name: "with-button" } },
          { title: "Status", property: "status", cell: { kind: "custom", name: "status-with-message" } },
          { title: "Team", property: "owner.team", cell: { kind: "custom", name: "no-such-renderer" } },
        ],
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByText("Failed")).toBeVisible();
    await expect(canvas.getAllByText("Core")[0]).toHaveAttribute("data-cell-problem", "unknown-renderer");
    // A button inside a cell owns its click: no row-selected.
    await userEvent.click(
      within(canvas.getByText("Smoke").closest("tr") as HTMLElement).getByRole("button", { name: "Copy" }),
    );
    await expect(canvas.getByTestId("story-store")).not.toHaveTextContent("selected");
    await userEvent.click(canvas.getByText("Smoke"));
    await expect(canvas.getByTestId("story-store")).toHaveTextContent('"selected": "2"');
  },
};

/** No columns configured: one per field of the first row (objects shown as JSON). */
export const InferredColumns: Story = {
  render: () => (
    <WidgetStory
      key="inferred"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{ inputs: { rows: "demo.rows" } }}
    />
  ),
};

/** Rows keyed by another property. */
export const CustomRowKey: Story = {
  render: () => (
    <WidgetStory
      key="row-key"
      definition={antdTable}
      seed={{
        demo: {
          users: [
            { email: "ann@example.com", name: "Ann" },
            { email: "bo@example.com", name: "Bo" },
          ],
        },
      }}
      viewModel={{ inputs: { rows: "demo.users" }, rowKey: "email" }}
    />
  ),
};

/** Columns as a loader derives them: what each header filters by, and which the server sorts by. */
const headerColumns = [
  { title: "#", property: "id", sortable: true },
  { title: "Name", property: "name", filter: { kind: "text" } },
  { title: "Team", property: "owner.team" },
  {
    title: "Status",
    property: "status",
    filter: { kind: "values", options: [{ value: "Success" }, { value: "Failed" }] },
  },
];

/**
 * HEADER FILTERS on the paged table — the same ones the infinite table has,
 * turned on with the `headerFilters` setting: a values column's list to
 * tick, a text column's SEARCH icon, a sortable header. The choice reaches
 * the store whole, under the request's own names (the reactions store it).
 */
export const HeaderFilters: Story = {
  render: () => (
    <WidgetStory
      key="header-filters"
      definition={antdTable}
      seed={{ demo: { rows, filterIn: {}, filterLike: {}, orderBy: {} } }}
      viewModel={{
        inputs: {
          rows: "demo.rows",
          filterIn: "demo.filterIn",
          filterLike: "demo.filterLike",
          orderBy: "demo.orderBy",
        },
        on: {
          "filter-changed": [
            { set: "demo.filterIn", from: "filterIn" },
            { set: "demo.filterLike", from: "filterLike" },
          ],
          "sort-changed": [{ set: "demo.orderBy", from: "orderBy" }],
        },
        columns: headerColumns,
        headerFilters: true,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const status = canvas.getByRole("columnheader", { name: /Status/ });
    await expect(within(status).getByRole("img", { name: "filter" })).toBeVisible();
    await expect(
      within(canvas.getByRole("columnheader", { name: /Name/ })).getByRole("img", { name: "search" }),
    ).toBeVisible();
    await userEvent.click(within(status).getByRole("button"));
    // A Select of several values: a pick filters AT ONCE — nothing to apply; Done only closes.
    const values = within(await within(document.body).findByRole("group", { name: "Values of Status" }));
    const store = canvas.getByTestId("story-store");
    // Searched by label: typing leaves the values that match.
    await userEvent.type(values.getByRole("combobox"), "succ");
    await waitFor(() => expect(within(document.body).getByTitle("Success")).toBeVisible());
    await waitFor(() => expect(within(document.body).queryByTitle("Failed")).toBeNull());
    await userEvent.click(within(document.body).getByTitle("Success"));
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": { "status": [ "Success" ] }'));
    // A second value is a second tag, and filters at once too.
    await userEvent.click(await within(document.body).findByTitle("Failed"));
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": { "status": [ "Success", "Failed" ] }'));
    // Reset filters by nothing and leaves the box open; Done closes it and changes nothing.
    await userEvent.click(values.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": {}'));
    await userEvent.click(values.getByRole("combobox"));
    await userEvent.click(await within(document.body).findByTitle("Failed"));
    await waitFor(() => expect(store).toHaveTextContent('"filterIn": { "status": [ "Failed" ] }'));
    await userEvent.click(values.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(within(document.body).queryByRole("group", { name: "Values of Status" })).toBeNull());
    await expect(store).toHaveTextContent('"filterIn": { "status": [ "Failed" ] }');
    await userEvent.click(within(canvas.getByRole("columnheader", { name: /#/ })).getByText("#"));
    await expect(store).toHaveTextContent('"orderBy": { "id": "ASC" }');
  },
};

/**
 * A DATE column is filtered by a PERIOD: its header's calendar icon opens a
 * start and an end, each a date and a time — typed here, never clicked in a calendar —, Filter
 * sends both under the request's `filterBetween`, and Reset takes the
 * period away again.
 */
export const HeaderPeriod: Story = {
  render: () => (
    <WidgetStory
      key="header-period"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows", filterBetween: "demo.filterBetween" },
        on: { "filter-changed": [{ set: "demo.filterBetween", from: "filterBetween" }] },
        columns: [
          { title: "Name", property: "name" },
          { title: "Started", property: "started", filter: { kind: "dates" } },
        ],
        headerFilters: true,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const body = within(document.body);
    const store = canvas.getByTestId("story-store");
    const started = canvas.getByRole("columnheader", { name: /Started/ });
    await expect(within(started).getByRole("img", { name: "calendar" })).toBeVisible();
    await userEvent.click(within(started).getByRole("button"));
    const period = await body.findByRole("group", { name: "Period of Started" });
    const [from, to] = within(period).getAllByRole("textbox");
    // Each end is a date AND a time, typed whole and kept as ISO with the machine's offset.
    await userEvent.type(from as HTMLElement, "2026-11-01 00:00{Enter}");
    await userEvent.type(to as HTMLElement, "2026-11-03 23:59{Enter}");
    await userEvent.click(within(period).getByRole("button", { name: "Filter" }));
    await waitFor(() => expect(store).toHaveTextContent('"filterBetween": { "started": [ "2026-11-01T00:00:00'));
    await expect(store).toHaveTextContent('"2026-11-03T23:59:00');
    // Reset clears the period and says so at once.
    await userEvent.click(within(started).getByRole("button"));
    await userEvent.click(
      within(await body.findByRole("group", { name: "Period of Started" })).getByRole("button", { name: "Reset" }),
    );
    await waitFor(() => expect(store).toHaveTextContent('"filterBetween": {}'));
  },
};

/** `time: false`: the period is of WHOLE DAYS, kept as `YYYY-MM-DD` — a date and a time is the default. */
const periodColumns = [
  { title: "Name", property: "name" },
  { title: "Started", property: "started", filter: { kind: "dates", time: false } },
];

/**
 * A period needs somewhere to live: while the `filterBetween` port is not
 * bound a date column has NO filter in its header — a loader gives every
 * date column one by default, and a calendar whose choice goes nowhere
 * would be worse than none.
 */
export const PeriodNeedsItsPort: Story = {
  render: () => (
    <WidgetStory
      key="period-unbound"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{ inputs: { rows: "demo.rows" }, columns: periodColumns, headerFilters: true }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(within(canvas.getByRole("columnheader", { name: /Started/ })).queryByRole("button")).toBeNull();
  },
};

/**
 * The FILTER ROW shows a date column's period as two fields, each its own:
 * a start date alone filters "from then on", the end date closes the period.
 */
export const FilterRowPeriod: Story = {
  render: () => (
    <WidgetStory
      key="filter-row-period"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows", filterBetween: "demo.filterBetween" },
        on: { "filter-changed": [{ set: "demo.filterBetween", from: "filterBetween" }] },
        columns: periodColumns,
        filterRow: true,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    const fields = () => within(canvas.getByRole("group", { name: "Filter Started" })).getAllByRole("textbox");
    await userEvent.type(fields()[0] as HTMLElement, "2026-11-01{Enter}");
    await waitFor(() => expect(store).toHaveTextContent('"filterBetween": { "started": [ "2026-11-01", "" ] }'));
    await userEvent.type(fields()[1] as HTMLElement, "2026-11-03{Enter}");
    await waitFor(() =>
      expect(store).toHaveTextContent('"filterBetween": { "started": [ "2026-11-01", "2026-11-03" ] }'),
    );
  },
};

/**
 * A header speaks for the columns it shows. What is filtered by through a
 * column the user HID in the column menu (or by a filter bar's own filter)
 * stays when another header's filter changes.
 */
export const FiltersOfHiddenColumnsStay: Story = {
  render: () => (
    <WidgetStory
      key="hidden-filters"
      definition={antdTable}
      seed={{
        demo: { rows, filterIn: { status: ["Failed"] }, columnState: { order: [], hidden: ["status"] } },
      }}
      viewModel={{
        inputs: { rows: "demo.rows", filterIn: "demo.filterIn", columnState: "demo.columnState" },
        on: { "filter-changed": [{ set: "demo.filterIn", from: "filterIn" }] },
        columns: [
          { title: "Name", property: "name" },
          {
            title: "Team",
            property: "owner.team",
            filter: { kind: "values", options: [{ value: "Core" }, { value: "Web" }] },
          },
          {
            title: "Status",
            property: "status",
            filter: { kind: "values", options: [{ value: "Success" }, { value: "Failed" }] },
          },
        ],
        headerFilters: true,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.queryByRole("columnheader", { name: /Status/ })).toBeNull();
    await userEvent.click(within(canvas.getByRole("columnheader", { name: /Team/ })).getByRole("button"));
    const values = within(await within(document.body).findByRole("group", { name: "Values of Team" }));
    await userEvent.click(values.getByRole("combobox"));
    await userEvent.click(await within(document.body).findByTitle("Core"));
    await waitFor(() =>
      expect(canvas.getByTestId("story-store")).toHaveTextContent(
        '"filterIn": { "status": [ "Failed" ], "owner.team": [ "Core" ] }',
      ),
    );
  },
};

/** Without the setting (the default) the same columns are plain headers: no trigger, no sorting. */
export const HeadersOff: Story = {
  render: () => (
    <WidgetStory
      key="headers-off"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{ inputs: { rows: "demo.rows" }, columns: headerColumns }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(within(canvas.getByRole("columnheader", { name: "Status" })).queryByRole("button")).toBeNull();
    await expect(within(canvas.getByRole("columnheader", { name: "Name" })).queryByRole("img")).toBeNull();
  },
};

/** Columns from the STORE (a table the server describes): the port wins over the setting. */
export const ColumnsFromTheStore: Story = {
  render: () => (
    <WidgetStory
      key="bound-columns"
      definition={antdTable}
      seed={{
        demo: {
          rows,
          columns: [
            { title: "Run", property: "name" },
            { title: "Result", property: "status" },
          ],
        },
      }}
      viewModel={{
        inputs: { rows: "demo.rows", columns: "demo.columns" },
        columns: [{ title: "Ignored while the port holds columns", property: "id" }],
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("columnheader", { name: "Result" })).toBeVisible();
    await expect(canvas.queryByRole("columnheader", { name: /Ignored/ })).toBeNull();
  },
};

const COLUMNS_KEY = "story:table-columns";
const headerTitles = (canvas: { getAllByRole: (role: string) => HTMLElement[] }) =>
  canvas.getAllByRole("columnheader").map((header) => header.textContent);

/**
 * The COLUMN MENU (`columnMenu`): the settings button above the table lists
 * every column with a checkbox; hiding one takes it out of the table and is
 * KEPT — with no `columnState` path bound, in the browser's local storage
 * under the table's key — and Reset brings the columns back as configured
 * and forgets what was kept.
 */
export const ColumnMenu: Story = {
  loaders: [() => globalThis.localStorage.removeItem(COLUMNS_KEY)],
  render: () => (
    <WidgetStory
      key="column-menu"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        columns: headerColumns,
        columnMenu: true,
        columnStateKey: COLUMNS_KEY,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const body = within(document.body);
    await expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]);
    await userEvent.click(canvas.getByRole("button", { name: "Columns" }));
    const reset = await body.findByRole("button", { name: "Reset" });
    // Nothing is changed yet: there is nothing to reset.
    await expect(reset).toBeDisabled();
    await userEvent.click(body.getByRole("checkbox", { name: "Team" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Status"]));
    await expect(JSON.parse(globalThis.localStorage.getItem(COLUMNS_KEY) ?? "{}")).toEqual({
      order: [],
      hidden: ["owner.team"],
    });
    // "Columns" above the list is every column at once.
    await userEvent.click(body.getByRole("checkbox", { name: "Columns" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));
    await userEvent.click(body.getByRole("checkbox", { name: "Name" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Team", "Status"]));
    await userEvent.click(reset);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));
    await expect(globalThis.localStorage.getItem(COLUMNS_KEY)).toBeNull();
  },
};

/** What local storage holds is how the table OPENS: the order kept and the hidden column, as after a reload. */
export const ColumnStateKept: Story = {
  loaders: [
    () =>
      globalThis.localStorage.setItem(
        COLUMNS_KEY,
        JSON.stringify({ order: ["status", "id", "name", "owner.team"], hidden: ["name"] }),
      ),
  ],
  render: () => (
    <WidgetStory
      key="column-state-kept"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        columns: headerColumns,
        columnMenu: true,
        columnStateKey: COLUMNS_KEY,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(headerTitles(canvas)).toEqual(["Status", "#", "Team"]);
    await userEvent.click(canvas.getByRole("button", { name: "Columns" }));
    await userEvent.click(await within(document.body).findByRole("button", { name: "Reset" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));
    globalThis.localStorage.removeItem(COLUMNS_KEY);
  },
};

/**
 * With the `columnState` port BOUND the state is the store's: the table
 * shows what the path holds, a change is emitted and written back by the
 * default reaction, and local storage is left alone.
 */
export const ColumnStateInTheStore: Story = {
  loaders: [() => globalThis.localStorage.removeItem("wirework:columns:demo.rows")],
  render: () => (
    <WidgetStory
      key="column-state-store"
      definition={antdTable}
      seed={{ demo: { rows, columnState: { order: [], hidden: ["id"] } } }}
      viewModel={{
        inputs: { rows: "demo.rows", columnState: "demo.columnState" },
        columns: headerColumns,
        columnMenu: true,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await expect(headerTitles(canvas)).toEqual(["Name", "Team", "Status"]);
    await userEvent.click(canvas.getByRole("button", { name: "Columns" }));
    await userEvent.click(await within(document.body).findByRole("checkbox", { name: "Status" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Name", "Team"]));
    await expect(canvas.getByTestId("story-store")).toHaveTextContent('"hidden": [ "id", "status" ]');
    await expect(globalThis.localStorage.getItem("wirework:columns:demo.rows")).toBeNull();
  },
};

/**
 * A column's header cell, by its title — the title it says whole (`data-head-tip`): its accessible name holds its
 * filter's icon too.
 */
function headerOfColumn(canvas: { getAllByRole: (role: string) => HTMLElement[] }, title: string): HTMLElement {
  const header = canvas.getAllByRole("columnheader").find((cell) => cell.dataset["headTip"] === title);
  if (header === undefined) throw new Error(`No header of a column titled "${title}"`);
  return header;
}

/** Where over a header the pointer is: just inside its first or its second edge, or that far across it (0 to 1). */
type Half = "first" | "second" | number;

/**
 * A header HELD — the browser's own drag, event by event: the press, the drag's start, then the pointer over
 * another header (`over`, as often as the scenario moves on; it says where the pointer was). The drag ends LET
 * GO — a drop, here on the page itself: anywhere is a place — or GIVEN UP: its end with no drop, what Escape is.
 */
async function holdHeader(from: HTMLElement, pressed = from) {
  const dataTransfer = new DataTransfer();
  await fireEvent.pointerDown(pressed);
  // False when the header refused to be dragged.
  const started = await fireEvent.dragStart(from, { dataTransfer });
  // The pointer level with that header (the table decides by where the pointer is ACROSS it), at that place across.
  const overAt = (other: HTMLElement, clientX: number) => {
    const { top, height } = other.getBoundingClientRect();
    return fireEvent.dragOver(other, { dataTransfer, clientX, clientY: top + height / 2 });
  };
  return {
    started,
    overAt,
    /**
     * The pointer coming over something new on the page, AWAY from the table (level with no column of it); false
     * when that place says it takes the drop.
     */
    enter: (place: Element) => fireEvent.dragEnter(place, { dataTransfer, clientX: -10, clientY: -10 }),
    over: async (other: HTMLElement, half: Half): Promise<number> => {
      const { left, right, width } = other.getBoundingClientRect();
      const clientX = half === "first" ? left + 2 : half === "second" ? right - 2 : left + width * half;
      await overAt(other, clientX);
      return clientX;
    },
    letGo: async () => {
      await fireEvent.drop(document.body, { dataTransfer });
      await fireEvent.dragEnd(from, { dataTransfer });
    },
    giveUp: () => fireEvent.dragEnd(from, { dataTransfer }),
  };
}

/** A header held over a half of another and let go at once. */
async function dragHeader(from: HTMLElement, other: HTMLElement, half: Half) {
  const held = await holdHeader(from);
  await held.over(other, half);
  await held.letGo();
}

/** How a cell slides: the first frame of its slide, as the browser has it (`translateX(110px)`) — or nothing. */
const slideOf = (cell: Element | null): string | undefined => {
  const slide = cell?.getAnimations().find((animation) => animation.id === COLUMN_SLIDE);
  const [first] = (slide?.effect as KeyframeEffect | null | undefined)?.getKeyframes() ?? [];
  return typeof first?.["transform"] === "string" ? first["transform"] : undefined;
};

/**
 * A HEADER IS DRAGGED to move its column (hooks/use-header-drag.ts) — the column menu's order, changed where the
 * columns stand. THE COLUMNS SWAP WHILE THE HEADER IS HELD: once the pointer is past the middle of another header
 * the dragged column takes that column's side, and the two SLIDE to their places — the one from the right to the
 * left, the one from the left to the right. Letting go only ends the drag and keeps the order (the column state's:
 * listed in the menu, undone by Reset); a drag given up puts the columns back, and nothing is kept. A press in a
 * header's own control (its filter icon) drags nothing.
 */
export const DragAHeader: Story = {
  loaders: [() => globalThis.localStorage.removeItem(COLUMNS_KEY)],
  render: () => (
    <WidgetStory
      key="drag-a-header"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows", orderBy: "demo.orderBy" },
        columns: headerColumns,
        headerFilters: true,
        columnMenu: true,
        columnStateKey: COLUMNS_KEY,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const kept = () => JSON.parse(globalThis.localStorage.getItem(COLUMNS_KEY) ?? "{}") as { order?: string[] };
    await expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]);
    // Every data column's header can be dragged.
    for (const title of ["#", "Name", "Team", "Status"]) {
      await expect(headerOfColumn(canvas, title)).toHaveAttribute("draggable", "true");
    }
    // What the drag carries is a type of its own, never plain text: let go over a text field it types nothing.
    // (Read from the event as it leaves the page: the document hears it after the header did.)
    let carried: string[] = [];
    document.addEventListener("dragstart", (event) => (carried = [...(event.dataTransfer?.types ?? [])]), {
      once: true,
    });
    await fireEvent.dragStart(headerOfColumn(canvas, "Team"), { dataTransfer: new DataTransfer() });
    await expect(carried).toEqual(["application/x-wirework-column"]);
    await fireEvent.dragEnd(headerOfColumn(canvas, "Team"));
    await expect(headerOfColumn(canvas, "Team")).not.toHaveAttribute("data-dragging");

    // Status HELD over the first half of Name: the two columns swap AT ONCE — the header is not let go yet.
    const status = headerOfColumn(canvas, "Status");
    const held = await holdHeader(status);
    await expect(held.started).toBe(true);
    await held.over(headerOfColumn(canvas, "Name"), "first");
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Status", "Name", "Team"]));
    // The header in hand is the element it was (its column was moved, not made anew), and says it is held.
    await expect(headerOfColumn(canvas, "Status")).toBe(status);
    await expect(status).toHaveAttribute("data-dragging", "true");
    // They SLIDE to their places: Status came from the right and moves to the left, Name from the left to the
    // right — the header and the cells of the column as one.
    await expect(slideOf(status)).toMatch(/^translateX\(\d/);
    await expect(slideOf(headerOfColumn(canvas, "Name"))).toMatch(/^translateX\(-\d/);
    await expect(slideOf(document.querySelector('td[data-property="status"]'))).toBe(slideOf(status));
    await expect(slideOf(headerOfColumn(canvas, "#"))).toBeUndefined();
    // Nothing is kept while the header is held.
    await expect(globalThis.localStorage.getItem(COLUMNS_KEY)).toBeNull();
    // ANYWHERE on the page takes the drop, from the moment the pointer comes over it (a `dragenter` it answers):
    // let go the instant it is over something new — the columns slide under it — the drag is still kept.
    await expect(await held.enter(document.body)).toBe(false);
    // Let go — anywhere: the columns stay as they stand, and the order is the column state's now.
    await held.letGo();
    await waitFor(() => expect(kept().order).toEqual(["id", "status", "name", "owner.team"]));
    await expect(headerTitles(canvas)).toEqual(["#", "Status", "Name", "Team"]);
    await expect(headerOfColumn(canvas, "Status")).not.toHaveAttribute("data-dragging");
    // The drag over, the page answers for no drag any more: somebody else's (a file brought over it) is theirs.
    await expect(await fireEvent.dragEnter(document.body, { dataTransfer: new DataTransfer() })).toBe(true);

    // GIVEN UP (Escape: the drag ends with no drop), the columns go back where they stood and nothing changes.
    const given = await holdHeader(headerOfColumn(canvas, "Team"));
    await given.over(headerOfColumn(canvas, "Status"), "first");
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Team", "Status", "Name"]));
    await given.giveUp();
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Status", "Name", "Team"]));
    await expect(kept().order).toEqual(["id", "status", "name", "owner.team"]);
    // The same of a drag to the RIGHT — where the header in hand is the element the page moved.
    const right = await holdHeader(headerOfColumn(canvas, "#"));
    await right.over(headerOfColumn(canvas, "Status"), 0.2);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Status", "#", "Name", "Team"]));
    await right.giveUp();
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Status", "Name", "Team"]));
    await expect(headerOfColumn(canvas, "#")).not.toHaveAttribute("data-dragging");
    await expect(kept().order).toEqual(["id", "status", "name", "owner.team"]);

    // Dragged back to where it was configured, nothing is left changed: no order is kept, nothing for Reset to undo.
    await dragHeader(headerOfColumn(canvas, "Status"), headerOfColumn(canvas, "Team"), "second");
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));
    await expect(globalThis.localStorage.getItem(COLUMNS_KEY)).toBeNull();

    // ONE drag past several columns: each is passed as the pointer comes past its middle. (That a drag sorts
    // nothing is a real pointer's to show — table-columns.feature: these events never click.)
    // The columns at rest first: what follows says where the pointer is by where a header is DRAWN, and three of
    // them are still sliding from the drag before. (Begun mid-slide, the places measured depended on how far the
    // slide had come — on a busy machine the pointer "came back" behind a swap, and the columns swapped back.)
    await waitFor(() =>
      expect(document.getAnimations().filter((animation) => animation.id === COLUMN_SLIDE)).toHaveLength(0),
    );
    const far = await holdHeader(headerOfColumn(canvas, "#"));
    // BY WHERE THE POINTER IS ACROSS THE TABLE: it has drifted down among the rows — a cell of Name is under it,
    // no header —, and the column is passed all the same.
    const cellOfName = document.querySelector<HTMLElement>('td[data-property="name"]');
    await expect(cellOfName).not.toBeNull();
    await far.overAt(cellOfName ?? document.body, headerOfColumn(canvas, "Name").getBoundingClientRect().right - 2);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Name", "#", "Team", "Status"]));
    await far.over(headerOfColumn(canvas, "Team"), "second");
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Name", "Team", "#", "Status"]));
    // A column is passed EARLY — 15% of the way into its header, well before its middle: a tenth in, nothing
    // moves; a fifth in, it has.
    await far.over(headerOfColumn(canvas, "Status"), 0.1);
    await expect(headerTitles(canvas)).toEqual(["Name", "Team", "#", "Status"]);
    const swappedAt = await far.over(headerOfColumn(canvas, "Status"), 0.2);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Name", "Team", "Status", "#"]));
    // The pointer HOLDING STILL, the two do not swap back — whatever is under it now, as often as the browser asks.
    for (const title of ["Status", "Team", "Status"]) await far.overAt(headerOfColumn(canvas, title), swappedAt);
    await expect(headerTitles(canvas)).toEqual(["Name", "Team", "Status", "#"]);
    // Brought back behind where they swapped, they do — and forth again.
    await far.overAt(headerOfColumn(canvas, "Status"), swappedAt - 30);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Name", "Team", "#", "Status"]));
    await far.over(headerOfColumn(canvas, "Status"), 0.2);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Name", "Team", "Status", "#"]));
    await far.letGo();
    // One change, of the whole drag.
    await waitFor(() => expect(kept().order).toEqual(["name", "owner.team", "status", "id"]));

    // A press in the header's own control is the control's: the header is not dragged from it.
    const name = headerOfColumn(canvas, "Name");
    const trigger = name.querySelector<HTMLElement>(".ant-table-filter-trigger");
    await expect(trigger).not.toBeNull();
    const refused = await holdHeader(name, trigger ?? name);
    await expect(refused.started).toBe(false);
    await refused.over(headerOfColumn(canvas, "#"), "second");
    await refused.letGo();
    await expect(headerTitles(canvas)).toEqual(["Name", "Team", "Status", "#"]);

    // The order is the column menu's: it lists the columns so, and Reset undoes the drags.
    await userEvent.click(canvas.getByRole("button", { name: "Columns" }));
    const body = within(document.body);
    await waitFor(() =>
      expect(
        [...document.body.querySelectorAll<HTMLElement>('[data-testid="table-column-item"]')].map(
          (line) => line.dataset["title"],
        ),
      ).toEqual(["Name", "Team", "Status", "#"]),
    );
    await userEvent.click(await body.findByRole("button", { name: "Reset" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));
    await expect(globalThis.localStorage.getItem(COLUMNS_KEY)).toBeNull();
  },
};

/**
 * A NARROW column past a WIDE one — the case the "not passed back at once" rule is for: the moment the two have
 * changed places the pointer, which has not moved, is deep inside the wide column again, far enough to send the
 * narrow one back. It does not go back — while the columns slide or after, however often the browser asks, and
 * though the hand trembles — until the pointer has come back behind where they swapped. And with the `columnState`
 * port BOUND the order held is nobody's but the drag's: the store is written once, when the header is let go.
 */
export const DragAHeaderPastAWideColumn: Story = {
  loaders: [() => globalThis.localStorage.removeItem("wirework:columns:demo.rows")],
  render: () => (
    <WidgetStory
      key="drag-past-a-wide-column"
      definition={antdTable}
      seed={{ demo: { rows, columnState: { order: [], hidden: [] } } }}
      viewModel={{
        inputs: { rows: "demo.rows", columnState: "demo.columnState" },
        columns: [
          { title: "#", property: "id", width: 60 },
          { title: "Message", property: "message", width: 320 },
          { title: "Team", property: "owner.team" },
        ],
        columnMenu: true,
      }}
    />
  ),
  play: async ({ canvas }) => {
    const store = canvas.getByTestId("story-store");
    const sliding = () => document.getAnimations().filter((animation) => animation.id === COLUMN_SLIDE).length;
    const message = () => headerOfColumn(canvas, "Message");
    await expect(headerTitles(canvas)).toEqual(["#", "Message", "Team"]);

    // "#" held a fifth of the way into Message: it has passed it.
    const held = await holdHeader(headerOfColumn(canvas, "#"));
    const swappedAt = await held.over(message(), 0.2);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Message", "#", "Team"]));

    // The pointer HOLDS STILL — over Message, which now lies under it again: nothing goes back, sliding …
    for (let asked = 0; asked < 3; asked += 1) await held.overAt(message(), swappedAt);
    await expect(headerTitles(canvas)).toEqual(["Message", "#", "Team"]);
    // … or come to rest.
    await waitFor(() => expect(sliding()).toBe(0));
    await held.overAt(message(), swappedAt);
    // Nor when the hand trembles.
    await held.overAt(message(), swappedAt - 6);
    await held.overAt(message(), swappedAt + 3);
    await expect(headerTitles(canvas)).toEqual(["Message", "#", "Team"]);

    // Brought back behind where they swapped, the column goes back — and on again when the pointer does.
    await held.overAt(message(), swappedAt - 7);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Message", "Team"]));
    await held.overAt(message(), swappedAt);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Message", "#", "Team"]));

    // Held, the order is the drag's own: the store says nothing of it …
    await expect(store).toHaveTextContent('"order": []');
    // … and let go, it is written there — the port is bound: local storage is left alone.
    await held.letGo();
    await waitFor(() => expect(store).toHaveTextContent('"order": [ "message", "id", "owner.team" ]'));
    await expect(headerTitles(canvas)).toEqual(["Message", "#", "Team"]);
    await expect(globalThis.localStorage.getItem("wirework:columns:demo.rows")).toBeNull();
  },
};

/**
 * A header is dragged AMONG ITS OWN: a pinned column stands at its edge whatever the order, so a drop across — a
 * column that is not pinned onto a pinned one — is no place at all (pinning is the menu's). And a table WITHOUT the
 * column menu keeps no order nobody could reset: its headers are not dragged.
 */
export const DragAHeaderAmongItsOwn: Story = {
  loaders: [
    () =>
      globalThis.localStorage.setItem(
        COLUMNS_KEY,
        JSON.stringify({ order: [], hidden: [], pinned: { id: "left", name: "left" } }),
      ),
  ],
  render: () => (
    <>
      <WidgetStory
        key="drag-among-its-own"
        definition={antdTable}
        seed={{ demo: { rows } }}
        viewModel={{
          inputs: { rows: "demo.rows" },
          columns: headerColumns,
          columnMenu: true,
          columnStateKey: COLUMNS_KEY,
        }}
      />
      <div data-testid="no-menu">
        <WidgetStory
          key="drag-no-menu"
          definition={antdTable}
          seed={{ demo: { rows } }}
          viewModel={{ inputs: { rows: "demo.rows" }, columns: headerColumns, columnMenu: false }}
        />
      </div>
    </>
  ),
  play: async ({ canvasElement }) => {
    const [pinnedTable] = canvasElement.querySelectorAll<HTMLElement>('[data-testid="antd-table"]');
    const table = within(pinnedTable ?? canvasElement);
    await expect(headerTitles(table)).toEqual(["#", "Name", "Team", "Status"]);
    await expect(headerOfColumn(table, "#")).toHaveAttribute("data-pinned", "left");
    await expect(headerOfColumn(table, "Name")).toHaveAttribute("data-pinned", "left");
    // Across the edge, either way: nothing moves — held there, or let go.
    const across = await holdHeader(headerOfColumn(table, "Team"));
    await expect(across.started).toBe(true);
    await across.over(headerOfColumn(table, "#"), "first");
    await expect(headerTitles(table)).toEqual(["#", "Name", "Team", "Status"]);
    await across.letGo();
    await dragHeader(headerOfColumn(table, "Name"), headerOfColumn(table, "Status"), "second");
    await expect(headerTitles(table)).toEqual(["#", "Name", "Team", "Status"]);
    // Among the ones pinned to one edge a pinned column moves — and stays pinned.
    await dragHeader(headerOfColumn(table, "Name"), headerOfColumn(table, "#"), "first");
    await waitFor(() => expect(headerTitles(table)).toEqual(["Name", "#", "Team", "Status"]));
    await expect(headerOfColumn(table, "Name")).toHaveAttribute("data-pinned", "left");
    // Among the ones not pinned it moves as anywhere.
    await dragHeader(headerOfColumn(table, "Status"), headerOfColumn(table, "Team"), "first");
    await waitFor(() => expect(headerTitles(table)).toEqual(["Name", "#", "Status", "Team"]));

    // Without the column menu a header is not dragged at all.
    const plain = within(canvasElement.querySelector<HTMLElement>('[data-testid="no-menu"]') ?? canvasElement);
    await expect(headerOfColumn(plain, "Name")).not.toHaveAttribute("draggable");
    globalThis.localStorage.removeItem(COLUMNS_KEY);
  },
};

/**
 * REQUIRED and PINNED columns. A column that says `required` is listed with
 * its checkbox locked: neither it nor "Columns" (every column at once) can
 * hide it — and a state that names it hidden anyway, kept before it became
 * required, does not; its line carries an "Always" tag. A column is PINNED
 * to the table's left or right edge from the three dots at the end of its
 * line (Pin left, Pin right; for a pinned one Unpin and the pin to the other
 * edge): it stands first or last, in the table and in the menu — which
 * shows the pinned ones in sections of their own, PINNED LEFT and PINNED
 * RIGHT, there only while a column is pinned to that edge.
 */
export const RequiredAndPinnedColumns: Story = {
  render: () => (
    <WidgetStory
      key="required-and-pinned"
      definition={antdTable}
      // The state says `id` is hidden: it is required, so it shows all the same.
      seed={{ demo: { rows, columnState: { order: [], hidden: ["id"] } } }}
      viewModel={{
        inputs: { rows: "demo.rows", columnState: "demo.columnState" },
        columns: headerColumns.map((column) => (column.property === "id" ? { ...column, required: true } : column)),
        columnMenu: true,
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const body = within(document.body);
    const store = canvas.getByTestId("story-store");
    const menuTitles = () => body.getAllByTestId("table-column-item").map((item) => item.dataset["title"]);
    const sections = () => body.getAllByTestId("table-column-section").map((caption) => caption.textContent);
    /** The three dots of a column's line: the actions a press on them opens are the ones expected, and one is chosen. */
    const choose = async (title: string, action: string, offered: string[]) => {
      await userEvent.click(body.getByRole("button", { name: `Actions of ${title}` }));
      await expect((await body.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual(offered);
      await userEvent.click(body.getByRole("menuitem", { name: action }));
      await waitFor(() => expect(body.queryAllByRole("menuitem")).toHaveLength(0));
    };
    const BOTH = ["Pin left", "Pin right"];
    await expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]);
    // The button says what it is for, beside its icon.
    await expect(canvas.getByRole("button", { name: "Columns" })).toHaveTextContent("Columns");
    await userEvent.click(canvas.getByRole("button", { name: "Columns" }));
    const required = await body.findByRole("checkbox", { name: "#" });
    await expect(required).toBeChecked();
    await expect(required).toBeDisabled();
    // A tag with a lock says why; only the required column has one.
    await expect(body.getAllByTestId("table-column-required").map((tag) => tag.textContent)).toEqual(["Always"]);
    // Nothing is pinned: one section, the columns.
    await expect(sections()).toEqual(["COLUMNS"]);
    // Every column at once: the required one stays.
    await userEvent.click(body.getByRole("checkbox", { name: "Columns" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#"]));
    await userEvent.click(body.getByRole("checkbox", { name: "Columns" }));
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));

    // THE THREE DOTS: under the pointer they say what they are — a tip, and no menu yet.
    const dots = body.getByRole("button", { name: "Actions of Team" });
    const actionsShown = () => body.queryAllByRole("menuitem").map((item) => item.textContent);
    // (The list of columns is a "tooltip" to the page as well: the dots' tip is told by its words.)
    const tips = () => body.queryAllByRole("tooltip").map((tip) => tip.textContent);
    await userEvent.hover(dots);
    await waitFor(() => expect(tips()).toContain("More actions"));
    await expect(actionsShown()).toEqual([]);
    // A PRESS opens the actions — the tip steps aside for them — and a press closes them.
    await userEvent.click(dots);
    await waitFor(() => expect(actionsShown()).toEqual(BOTH));
    await expect(dots).toHaveAttribute("aria-expanded", "true");
    await waitFor(() => expect(tips()).not.toContain("More actions"));
    await userEvent.click(dots);
    await waitFor(() => expect(actionsShown()).toEqual([]));
    await expect(dots).toHaveAttribute("aria-expanded", "false");
    // Open, they close at a press ANYWHERE outside them: elsewhere in the list of columns, and on the page behind.
    await userEvent.click(dots);
    await waitFor(() => expect(actionsShown()).toEqual(BOTH));
    await userEvent.click(body.getByTestId("table-column-list"));
    await waitFor(() => expect(actionsShown()).toEqual([]));
    // The keyboard's press is a press: Enter opens them, Escape closes them — and the list of columns stays.
    dots.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(actionsShown()).toEqual(BOTH));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(actionsShown()).toEqual([]));
    await expect(body.getByTestId("table-column-list")).toBeVisible();

    // Pinned to the left it stands first, to the right last — in the table and in the menu, each in its section.
    await choose("Status", "Pin left", BOTH);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Status", "#", "Name", "Team"]));
    await expect(sections()).toEqual(["PINNED LEFT", "COLUMNS"]);
    await choose("Name", "Pin right", BOTH);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["Status", "#", "Team", "Name"]));
    await expect(menuTitles()).toEqual(["Status", "#", "Team", "Name"]);
    await expect(sections()).toEqual(["PINNED LEFT", "COLUMNS", "PINNED RIGHT"]);
    await expect(canvas.getByRole("columnheader", { name: "Status" })).toHaveAttribute("data-pinned", "left");
    await expect(canvas.getByRole("columnheader", { name: "Name" })).toHaveAttribute("data-pinned", "right");
    await expect(store).toHaveTextContent('"pinned": { "status": "left", "name": "right" }');
    // A required column is pinned like any other.
    await choose("#", "Pin left", BOTH);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Status", "Team", "Name"]));
    await expect(canvas.getByRole("columnheader", { name: "#" })).toHaveAttribute("data-pinned", "left");

    // A pinned column offers the way back and the OTHER edge: there in one step. Unpin lets go; with the last pin
    // of an edge gone its section is gone too.
    await choose("Status", "Pin right", ["Unpin", "Pin right"]);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Team", "Name", "Status"]));
    await choose("Status", "Unpin", ["Unpin", "Pin left"]);
    await choose("Name", "Unpin", ["Unpin", "Pin left"]);
    await waitFor(() => expect(headerTitles(canvas)).toEqual(["#", "Name", "Team", "Status"]));
    await expect(sections()).toEqual(["PINNED LEFT", "COLUMNS"]);
    await userEvent.click(body.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(sections()).toEqual(["COLUMNS"]));
    await expect(store).not.toHaveTextContent("pinned");
  },
};

/** Eight plain columns: 8 × 110 = 880 px is the least the table needs. */
const wideColumns = ["a", "b", "c", "d", "e", "f", "g", "h"].map((name) => ({
  title: `Column ${name.toUpperCase()}`,
  property: name,
}));
const wideRows = [1, 2, 3].map((id) => ({
  id: String(id),
  ...Object.fromEntries(wideColumns.map((column) => [column.property, `${column.property}${id}`])),
}));

/** The box a table scrolls sideways in, if any: an ancestor of its `table` that shows less than it holds. */
function sidewaysBox(root: HTMLElement): HTMLElement | undefined {
  for (let box = root.querySelector("table")?.parentElement; box && box !== root; box = box.parentElement) {
    const scrolls = ["auto", "scroll"].includes(getComputedStyle(box).overflowX);
    if (scrolls && box.scrollWidth > box.clientWidth + 1) return box;
  }
  return undefined;
}

/**
 * SIDEWAYS SCROLL: the least width a table needs is the sum of its columns'
 * widths — 110 px each unless the column says its own, an id column 88. In
 * a box narrower than that the table keeps its width and scrolls sideways.
 */
export const SidewaysScroll: Story = {
  render: () => (
    <div style={{ width: 600 }}>
      <WidgetStory
        key="sideways"
        definition={antdTable}
        seed={{ demo: { rows: wideRows } }}
        viewModel={{ inputs: { rows: "demo.rows" }, columns: wideColumns }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const widget = canvas.getByTestId("antd-table");
    await expect(widget).toHaveAttribute("data-min-width", "880");
    await waitFor(() => expect(sidewaysBox(widget)).toBeDefined());
    await expect(canvas.getByRole("table").getBoundingClientRect().width).toBeGreaterThanOrEqual(880);
  },
};

/** In a box wider than the columns need, the table stretches to fill it — nothing scrolls. */
export const FillsAWiderBox: Story = {
  render: () => (
    <div style={{ width: 1000 }}>
      <WidgetStory
        key="fills"
        definition={antdTable}
        seed={{ demo: { rows: wideRows } }}
        viewModel={{ inputs: { rows: "demo.rows" }, columns: wideColumns }}
      />
    </div>
  ),
  play: async ({ canvas }) => {
    const widget = canvas.getByTestId("antd-table");
    await expect(sidewaysBox(widget)).toBeUndefined();
    await expect(canvas.getByRole("table").getBoundingClientRect().width).toBeGreaterThan(900);
  },
};

/** The widths the sum is made of: an id column 88, a column's own `width`, 110 for the rest. */
export const ColumnWidths: Story = {
  render: () => (
    <WidgetStory
      key="widths"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        columns: [
          { title: "#", property: "id" },
          { title: "Name", property: "name", width: 300 },
          { title: "Status", property: "status" },
        ],
      }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByTestId("antd-table")).toHaveAttribute("data-min-width", "498");
  },
};

/** What the toolbar stories share: a filtered table whose reactions store the choice and note a refresh. */
const toolbarViewModel = {
  inputs: { rows: "demo.rows", filterIn: "demo.filterIn", filterLike: "demo.filterLike" },
  on: {
    "filter-changed": [
      { set: "demo.filterIn", from: "filterIn" },
      { set: "demo.filterLike", from: "filterLike" },
    ],
    refresh: [{ set: "demo.asked", value: "again" }],
  },
  columns: headerColumns,
  headerFilters: true,
};
const toolbarSeed = { demo: { rows, filterIn: { status: ["Failed"] }, filterLike: { name: "smoke" } } };

/**
 * The TOOLBAR: the tools the page lists, beside the column menu's button.
 * "Reset filters" filters by nothing — and has nothing to do once nothing is
 * filtered by —, "Reload" emits `refresh` for a reaction to ask for the rows.
 */
export const Toolbar: Story = {
  render: () => (
    <WidgetStory
      key="toolbar"
      definition={antdTable}
      seed={toolbarSeed}
      viewModel={{ ...toolbarViewModel, toolbar: [{ name: "reset-filters" }, { name: "refresh" }] }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const tools = within(canvas.getByRole("toolbar", { name: "Table tools" }));
    const store = canvas.getByTestId("story-store");
    const reset = tools.getByRole("button", { name: "Reset Filters" });
    await expect(reset).toBeEnabled();
    await userEvent.click(reset);
    await expect(store).toHaveTextContent('"filterIn": {}');
    await expect(store).toHaveTextContent('"filterLike": {}');
    await waitFor(() => expect(reset).toBeDisabled());
    await userEvent.click(tools.getByRole("button", { name: "Reload" }));
    await expect(store).toHaveTextContent('"asked": "again"');
    // The column menu's button stands in the same row, last.
    await expect(tools.getByRole("button", { name: "Columns" })).toBeVisible();
  },
};

/** No toolbar listed and the column menu off: nothing above the table. */
export const NoToolbar: Story = {
  render: () => (
    <WidgetStory
      key="no-toolbar"
      definition={antdTable}
      seed={toolbarSeed}
      viewModel={{ ...toolbarViewModel, columnMenu: false }}
    />
  ),
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("toolbar")).toBeNull();
  },
};

/** A refresher of the HOST's own: it shows what it likes and asks through what it is handed. */
function HostRefresher({ params, loading, refresh }: TableToolbarItemProps) {
  return (
    <Button size="small" loading={loading} onClick={refresh}>
      {typeof params["label"] === "string" ? params["label"] : "Refresh"}
    </Button>
  );
}

/** A tool no standard item is: it reads the table's state. */
function FilteredNote({ filtered }: TableToolbarItemProps) {
  return <Tag>{filtered ? "filtered" : "everything"}</Tag>;
}

/**
 * The host's own items, registered by name as its cells are: one under the
 * standard name `refresh` REPLACES the standard refresher, a new name adds a
 * tool. A name nothing is registered under is left out.
 */
export const CustomToolbarItems: Story = {
  render: () => (
    <WidgetStory
      key="custom-toolbar"
      definition={createAntdTable({ toolbar: { refresh: HostRefresher, "filtered-note": FilteredNote } })}
      seed={toolbarSeed}
      viewModel={{
        ...toolbarViewModel,
        toolbar: [
          { name: "filtered-note" },
          { name: "reset-filters" },
          { name: "refresh", params: { label: "Fetch again" } },
          { name: "no-such-item" },
        ],
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const tools = within(canvas.getByRole("toolbar", { name: "Table tools" }));
    await expect(tools.getAllByTestId("table-toolbar-item").map((item) => item.dataset["name"])).toEqual([
      "filtered-note",
      "reset-filters",
      "refresh",
    ]);
    await expect(tools.queryByRole("button", { name: "Reload" })).toBeNull();
    await userEvent.click(tools.getByRole("button", { name: "Fetch again" }));
    await expect(canvas.getByTestId("story-store")).toHaveTextContent('"asked": "again"');
    await expect(tools.getByText("filtered")).toBeVisible();
    await userEvent.click(tools.getByRole("button", { name: "Reset Filters" }));
    await expect(await tools.findByText("everything")).toBeVisible();
  },
};

/** The body cell of a row, by the row's key and the column's property. */
const bodyCell = (root: HTMLElement, key: string, property: string): HTMLElement => {
  const cell = root.querySelector<HTMLElement>(`tr[data-row-key="${key}"] td[data-property="${property}"]`);
  if (cell === null) throw new Error(`no cell ${property} in row ${key}`);
  return cell;
};

/**
 * CELLS ARE SELECTED like a spreadsheet's: a click selects one — outlined,
 * with the small square at its corner —, Shift+click a rectangle from it.
 * A right click opens the menu; Copy with headers puts the rectangle on the
 * clipboard — a tag as its text, a link as the address it leads to — and
 * emits `cells-copied`, which this story's reaction stores. Ctrl+C copies
 * too; Escape lets the selection go. (A drag is a real pointer's work: the
 * e2e suite's `table-copy.feature`.)
 */
export const CellSelection: Story = {
  render: () => (
    <WidgetStory
      key="cell-selection"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        on: {
          "cells-copied": [
            { set: "demo.copied", from: "text" },
            { set: "demo.copiedRows", from: "rows" },
          ],
        },
        columns: cellColumns,
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = canvas.getByTestId("antd-table");
    const store = canvas.getByTestId("story-store");
    await expect(table).not.toHaveAttribute("data-selected");
    await userEvent.click(bodyCell(canvasElement, "1", "owner.team"));
    await expect(table).toHaveAttribute("data-selected", "1-3/1-3");
    await expect(bodyCell(canvasElement, "1", "owner.team")).toHaveAttribute("data-handle", "true");
    await expect(bodyCell(canvasElement, "1", "owner.team")).toHaveAttribute("data-edge", "top right bottom left");
    // Shift+click: from the cell it started at to this one — the corner's square moves to the rectangle's last cell.
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(bodyCell(canvasElement, "2", "status"));
    await userEvent.keyboard("{/Shift}");
    await expect(table).toHaveAttribute("data-selected", "1-3/2-4");
    await expect(bodyCell(canvasElement, "1", "owner.team")).toHaveAttribute("data-anchor", "true");
    await expect(bodyCell(canvasElement, "2", "status")).toHaveAttribute("data-handle", "true");
    await expect(bodyCell(canvasElement, "1", "status")).toHaveAttribute("data-edge", "top right");
    // Ctrl+C: the rectangle, a line per row, tabs between (the store's readout shows them escaped).
    await userEvent.keyboard("{Control>}c{/Control}");
    await expect(store).toHaveTextContent('"copied": "Core\\tSuccess\\nWeb\\tFailed"');
    await expect(store).toHaveTextContent('"copiedRows": 2');
    // A right click outside the selection selects that cell; the menu copies it with its title — a link as its address.
    await fireEvent.contextMenu(bodyCell(canvasElement, "3", "name"));
    await expect(table).toHaveAttribute("data-selected", "3-2/3-2");
    const menu = within(document.body);
    await expect((await menu.findAllByRole("menuitem")).map((item) => item.textContent)).toEqual([
      "Copy",
      "Copy with headers",
      "Export as CSV",
    ]);
    await userEvent.click(menu.getByRole("menuitem", { name: "Copy with headers" }));
    await expect(store).toHaveTextContent(`"copied": "Name\\n${window.location.origin}/demo/runs/3"`);
    // Escape lets the selection go (the keys arrive from the row the click focused).
    await userEvent.click(bodyCell(canvasElement, "1", "owner.team"));
    await userEvent.keyboard("{Escape}");
    await expect(table).not.toHaveAttribute("data-selected");
  },
};

/** With `cellSelection` off the cells are plain: nothing is selected, and a right click is the browser's. */
export const CellSelectionOff: Story = {
  render: () => (
    <WidgetStory
      key="cell-selection-off"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{ inputs: { rows: "demo.rows" }, columns: cellColumns, cellSelection: false }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = canvas.getByTestId("antd-table");
    await userEvent.click(bodyCell(canvasElement, "1", "owner.team"));
    await expect(table).not.toHaveAttribute("data-selected");
    await expect(bodyCell(canvasElement, "1", "owner.team")).not.toHaveAttribute("data-at-row");
    await fireEvent.contextMenu(bodyCell(canvasElement, "1", "owner.team"));
    await expect(within(document.body).queryByRole("menuitem")).toBeNull();
  },
};

/**
 * A LINK MAY KEEP ITS RIGHT CLICK FOR THE BROWSER (`contextMenu: "browser"`
 * on the column's cell — here Name): on that link the browser's own menu
 * opens, with "Open link in new tab" — the table prevents nothing, opens no
 * menu of its own and selects nothing. The cell's room beside the link, and
 * a link that does not say so (#), open the table's menu as every cell does.
 */
export const LinkWithTheBrowsersMenu: Story = {
  render: () => (
    <WidgetStory
      key="link-browsers-menu"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        columns: cellColumns.map((column) =>
          column.property === "name"
            ? { ...column, cell: { kind: "link", to: "/demo/runs/{id}", contextMenu: "browser" } }
            : column,
        ),
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = canvas.getByTestId("antd-table");
    const menu = within(document.body);
    const link = (key: string, property: string): HTMLElement => {
      const anchor = bodyCell(canvasElement, key, property).querySelector<HTMLElement>("a[href]");
      if (anchor === null) throw new Error(`no link in ${property} of row ${key}`);
      return anchor;
    };
    await expect(link("2", "name")).toHaveAttribute("data-menu", "browser");
    await expect(link("2", "id")).toHaveAttribute("data-menu", "table");
    // On the link: the event is left as it came (`true`: nobody prevented it) — the browser's menu is what opens.
    await expect(await fireEvent.contextMenu(link("2", "name"))).toBe(true);
    await expect(menu.queryByRole("menuitem")).toBeNull();
    await expect(table).not.toHaveAttribute("data-selected");
    // Beside the link, in the same cell: the table's menu, and the cell selected.
    await expect(await fireEvent.contextMenu(bodyCell(canvasElement, "2", "name"))).toBe(false);
    await expect(table).toHaveAttribute("data-selected", "2-2/2-2");
    await expect(await menu.findAllByRole("menuitem")).toHaveLength(3);
    await userEvent.click(menu.getByRole("menuitem", { name: "Copy" }));
    await waitFor(() => expect(menu.queryByRole("menuitem")).toBeNull());
    // A link that does not say so is the table's, as it was.
    await expect(await fireEvent.contextMenu(link("3", "id"))).toBe(false);
    await expect(table).toHaveAttribute("data-selected", "3-1/3-1");
    await expect(await menu.findAllByRole("menuitem")).toHaveLength(3);
  },
};

/**
 * A ROW THAT IS ITS LINK (`rowLink`: the property of a link column), in a
 * table whose CELLS WAIT FOR A KEY (`cellSelectionKey: "modifier"`). A plain
 * click anywhere on a row — on a cell that is no link too — opens the row
 * and follows its link (`row-selected`, then `link-clicked` with the
 * address), and selects no cell on the way. With Command, Ctrl or the
 * Windows key held the press is the CELLS' alone: it selects, Shift reaches
 * further, and neither the row nor its link hears of it.
 */
export const RowIsItsLink: Story = {
  render: () => (
    <WidgetStory
      key="row-is-its-link"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        columns: cellColumns,
        rowLink: "name",
        cellSelectionKey: "modifier",
        on: {
          "row-selected": [{ set: "demo.opened", from: "key" }],
          "link-clicked": [{ set: "demo.followed", from: "href" }],
          "cells-copied": [{ set: "demo.copied", from: "text" }],
        },
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = canvas.getByTestId("antd-table");
    const store = canvas.getByTestId("story-store");
    await expect(table).toHaveAttribute("data-row-link", "name");
    await expect(table).toHaveAttribute("data-cell-selection-key", "modifier");
    // A plain click on a cell that is no link: the row is opened and its link followed — and no cell is selected.
    await userEvent.click(bodyCell(canvasElement, "2", "owner.team"));
    await waitFor(() => expect(store).toHaveTextContent('"followed": "/demo/runs/2"'));
    await expect(store).toHaveTextContent('"opened": "2"');
    await expect(table).not.toHaveAttribute("data-selected");

    // With Command (the Windows key) held the press is the cells': one is selected, the row and its link hear nothing.
    await userEvent.keyboard("{Meta>}");
    await userEvent.click(bodyCell(canvasElement, "3", "owner.team"));
    await userEvent.keyboard("{/Meta}");
    await expect(table).toHaveAttribute("data-selected", "3-3/3-3");
    await expect(store).toHaveTextContent('"opened": "2"');
    await expect(store).toHaveTextContent('"followed": "/demo/runs/2"');
    // Shift reaches from the first cell selected, as it always did — and is no click on the row either.
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(bodyCell(canvasElement, "1", "status"));
    await userEvent.keyboard("{/Shift}");
    await expect(table).toHaveAttribute("data-selected", "1-3/3-4");
    await expect(store).toHaveTextContent('"opened": "2"');
    // Ctrl selects as Command does.
    await userEvent.keyboard("{Control>}");
    await userEvent.click(bodyCell(canvasElement, "1", "owner.team"));
    await userEvent.keyboard("{/Control}");
    await expect(table).toHaveAttribute("data-selected", "1-3/1-3");
    // What is selected is copied as ever.
    await userEvent.keyboard("{Control>}c{/Control}");
    await waitFor(() => expect(store).toHaveTextContent('"copied": "Core"'));

    // A plain click again: the row's — the cells selected stay as they are.
    await userEvent.click(bodyCell(canvasElement, "3", "status"));
    await waitFor(() => expect(store).toHaveTextContent('"followed": "/demo/runs/3"'));
    await expect(store).toHaveTextContent('"opened": "3"');
    await expect(table).toHaveAttribute("data-selected", "1-3/1-3");
    // The keyboard follows a row as a click does: Enter on it.
    const first = canvasElement.querySelector<HTMLElement>('tr[data-row-key="1"]');
    first?.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(store).toHaveTextContent('"followed": "/demo/runs/1"'));
    await expect(store).toHaveTextContent('"opened": "1"');
  },
};

/**
 * `rowLink` alone, the cells selected as they come (`cellSelectionKey`
 * "none"): a plain click then does both — it selects the cell and follows
 * the row —, and a click with a key held is still the row's, opening it and
 * following nothing: only a plain click follows a link. A `rowLink` that
 * names no link column leaves the rows as they were.
 */
export const RowLinkAlone: Story = {
  render: () => (
    <WidgetStory
      key="row-link-alone"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        inputs: { rows: "demo.rows" },
        columns: cellColumns,
        rowLink: "name",
        on: {
          "row-selected": [{ set: "demo.opened", from: "key" }],
          "link-clicked": [{ set: "demo.followed", from: "href" }],
        },
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const table = canvas.getByTestId("antd-table");
    const store = canvas.getByTestId("story-store");
    await expect(table).toHaveAttribute("data-cell-selection-key", "none");
    await userEvent.click(bodyCell(canvasElement, "2", "status"));
    await waitFor(() => expect(store).toHaveTextContent('"followed": "/demo/runs/2"'));
    await expect(table).toHaveAttribute("data-selected", "2-4/2-4");
    // A key held: the row is opened, nothing is followed.
    await userEvent.keyboard("{Meta>}");
    await userEvent.click(bodyCell(canvasElement, "3", "status"));
    await userEvent.keyboard("{/Meta}");
    await waitFor(() => expect(store).toHaveTextContent('"opened": "3"'));
    await expect(store).toHaveTextContent('"followed": "/demo/runs/2"');
  },
};

const LONG_NAME = "A nightly run of every suite the project has, on every browser it supports, twice over";
const longRows = [
  { id: "1", name: LONG_NAME, note: "short" },
  { id: "2", name: "Smoke", note: "short" },
];
const longColumns = [
  { title: "#", property: "id" },
  { title: "Name", property: "name", width: 140 },
  { title: "Note", property: "note" },
];

/**
 * A cell is ONE LINE: a text longer than its column is cut with an ellipsis
 * — the pointer over it shows the value whole, in a tip —, so the row with
 * it is as tall as the row without. A cell that fits has no tip.
 */
export const OneLineCells: Story = {
  render: () => (
    <div style={{ width: 420 }}>
      <WidgetStory
        key="one-line-cells"
        definition={antdTable}
        seed={{ demo: { rows: longRows } }}
        viewModel={{ inputs: { rows: "demo.rows" }, columns: longColumns }}
      />
    </div>
  ),
  play: async ({ canvasElement, userEvent }) => {
    const long = bodyCell(canvasElement, "1", "name");
    const body = within(document.body);
    await expect(getComputedStyle(long).textOverflow).toBe("ellipsis");
    await expect(long.scrollWidth).toBeGreaterThan(long.clientWidth);
    await expect(long.offsetHeight).toBe(bodyCell(canvasElement, "2", "name").offsetHeight);
    await expect(body.queryByRole("tooltip")).toBeNull();
    await userEvent.hover(long);
    await expect(await body.findByRole("tooltip")).toHaveTextContent(LONG_NAME);
    // A cell that fits says nothing more than it shows.
    await userEvent.hover(bodyCell(canvasElement, "2", "name"));
    await waitFor(() => expect(body.queryByRole("tooltip")).toBeNull());
  },
};

const LONG_TITLE = "The name the run was given when it was started";
const LONG_SORTED_TITLE = "Whatever was noted about the run afterwards";
const longTitleColumns = [
  { title: "#", property: "id" },
  { title: LONG_TITLE, property: "name", width: 140 },
  // A header with a sorter and a filter icon is a flexbox in antd: its title is cut too, the icons stay in the cell.
  { title: LONG_SORTED_TITLE, property: "note", width: 140, sortable: true, filter: { kind: "text" as const } },
];
const headTitle = (root: HTMLElement, title: string): HTMLElement => {
  const head = root.querySelector<HTMLElement>(`thead th[data-head-tip="${title}"]`);
  if (head === null) throw new Error(`no header titled "${title}"`);
  return head;
};

/**
 * `oneLineHeaders`: every header is ONE LINE — a title longer than its
 * column is cut with an ellipsis, and the pointer over it shows it whole,
 * in the tip a cut cell has. A title that fits has no tip.
 */
export const OneLineHeaders: Story = {
  render: () => (
    <div style={{ width: 420 }}>
      <WidgetStory
        key="one-line-headers"
        definition={antdTable}
        seed={{ demo: { rows: longRows } }}
        viewModel={{
          inputs: { rows: "demo.rows" },
          columns: longTitleColumns,
          headerFilters: true,
          oneLineHeaders: true,
        }}
      />
    </div>
  ),
  play: async ({ canvasElement, userEvent }) => {
    const body = within(document.body);
    const short = headTitle(canvasElement, "#");
    for (const title of [LONG_TITLE, LONG_SORTED_TITLE]) {
      const long = headTitle(canvasElement, title);
      // What is cut: the header cell itself, or — beside a sorter and a filter icon — the title's own box in it.
      const cut = cutBoxOf(long);
      await expect(getComputedStyle(cut).textOverflow).toBe("ellipsis");
      await expect(cut.scrollWidth).toBeGreaterThan(cut.clientWidth);
      // One line: a header of two lines would be over fifty pixels tall.
      await expect(long.offsetHeight).toBeLessThan(50);
      // The header is still named by its whole title.
      await expect(within(canvasElement).getByRole("columnheader", { name: title })).toBe(long);
      await userEvent.hover(long);
      await expect(await body.findByRole("tooltip")).toHaveTextContent(title);
    }
    // The icons of the sorted, filtered header are inside it: nothing was pushed out.
    const sorted = headTitle(canvasElement, LONG_SORTED_TITLE);
    const edge = sorted.getBoundingClientRect().right;
    for (const icon of sorted.querySelectorAll(".anticon")) {
      await expect(icon.getBoundingClientRect().right).toBeLessThanOrEqual(edge);
    }
    // A title that fits says nothing more than it shows.
    await userEvent.hover(short);
    await waitFor(() => expect(body.queryByRole("tooltip")).toBeNull());
  },
};

/** Without the setting a long title wraps onto more lines, as it always did, and has no tip. */
export const WrappedHeaders: Story = {
  render: () => (
    <div style={{ width: 420 }}>
      <WidgetStory
        key="wrapped-headers"
        definition={antdTable}
        seed={{ demo: { rows: longRows } }}
        viewModel={{ inputs: { rows: "demo.rows" }, columns: longTitleColumns }}
      />
    </div>
  ),
  play: async ({ canvasElement, userEvent }) => {
    const long = headTitle(canvasElement, LONG_TITLE);
    // More lines than one: the header row is over fifty pixels tall.
    await expect(long.offsetHeight).toBeGreaterThan(50);
    await userEvent.hover(long);
    await expect(within(document.body).queryByRole("tooltip")).toBeNull();
  },
};

/** With `wrapCells` on the text wraps instead: nothing is cut, and the row grows with it. */
export const WrappedCells: Story = {
  render: () => (
    <div style={{ width: 420 }}>
      <WidgetStory
        key="wrapped-cells"
        definition={antdTable}
        seed={{ demo: { rows: longRows } }}
        viewModel={{ inputs: { rows: "demo.rows" }, columns: longColumns, wrapCells: true }}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const long = bodyCell(canvasElement, "1", "name");
    await expect(long.scrollWidth).toBe(long.clientWidth);
    await expect(long.offsetHeight).toBeGreaterThan(bodyCell(canvasElement, "2", "name").offsetHeight);
  },
};

const favoriteRows = [
  { id: "1", name: "Nightly", status: "Success", favorite: false },
  { id: "2", name: "Smoke", status: "Failed", favorite: true },
];
const favoriteColumns = [
  { title: "#", property: "id" },
  { title: "Name", property: "name" },
  { title: "Status", property: "status" },
];
const rowActionsViewModel = {
  inputs: { rows: "demo.rows" },
  columns: favoriteColumns,
  on: {
    "row-action": [{ set: "demo.acted" }],
    "row-selected": [{ set: "demo.selected", from: "key" }],
  },
};

/** The row actions of a row, each by the name it was listed under. */
const rowActions = (root: HTMLElement, key: string): HTMLElement[] => [
  ...root.querySelectorAll<HTMLElement>(`tr[data-row-key="${key}"] [data-testid="table-row-action"]`),
];
const rowAction = (root: HTMLElement, key: string, name: string): HTMLElement => {
  const action = rowActions(root, key).find((candidate) => candidate.dataset["name"] === name);
  if (action === undefined) throw new Error(`no row action ${name} in row ${key}`);
  return action;
};

/**
 * ROW ACTIONS (doc/ADR/0020-row-actions.md): the standard `favorite`, a star
 * at the START of every row, in a column of its own that is no data column.
 * It is out of sight until its row is hovered or holds the focus — a real
 * pointer's hover is the e2e suite's (`row-actions.feature`); the focus is
 * shown here — and stays in view on a row that IS a favourite. Pressing it
 * emits `row-action` with the state asked for, and never selects the row.
 */
export const RowActions: Story = {
  render: () => (
    <WidgetStory
      key="row-actions"
      definition={antdTable}
      seed={{ demo: { rows: favoriteRows } }}
      viewModel={{ ...rowActionsViewModel, rowActions: [{ name: "favorite" }] }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    // Before the first data column, and not one of them: it has no property and takes no part in the cell selection.
    const cell = canvasElement.querySelector<HTMLElement>('tr[data-row-key="1"] td');
    await expect(cell).toHaveAttribute("data-cell", "actions");
    await expect(cell).not.toHaveAttribute("data-property");
    await expect(cell).not.toHaveAttribute("data-at-column");
    await expect(canvas.getByRole("columnheader", { name: "Row actions" })).toBeInTheDocument();

    const star = rowAction(canvasElement, "1", "favorite");
    const marked = rowAction(canvasElement, "2", "favorite");
    await expect(getComputedStyle(star).opacity).toBe("0");
    // A row that IS a favourite says so without a hover.
    await expect(getComputedStyle(marked).opacity).toBe("1");
    await expect(within(marked).getByRole("button", { name: "Favorite" })).toHaveAttribute("aria-pressed", "true");

    // The keyboard reaches a row, and its actions show.
    canvasElement.querySelector<HTMLElement>('tr[data-row-key="1"]')?.focus();
    await waitFor(() => expect(getComputedStyle(star).opacity).toBe("1"));

    await userEvent.click(within(star).getByRole("button", { name: "Favorite" }));
    await expect(store).toHaveTextContent('"name": "favorite"');
    await expect(store).toHaveTextContent('"key": "1"');
    await expect(store).toHaveTextContent('"active": true');
    // The action owns its press: the row was not selected.
    await expect(store).not.toHaveTextContent('"selected"');
    // Taking the mark away asks for the other state.
    await userEvent.click(within(marked).getByRole("button", { name: "Favorite" }));
    await expect(store).toHaveTextContent('"key": "2"');
    await expect(store).toHaveTextContent('"active": false');
  },
};

/** A row action of the HOST's own: it shows what it likes and says what it likes through `act`. */
function PinAction({ params, rowKey, act }: TableRowActionProps) {
  return (
    <Button size="small" type="text" onClick={() => act({ pinned: rowKey })}>
      {typeof params["label"] === "string" ? params["label"] : "Pin"}
    </Button>
  );
}

/** The host's own star, under the standard name. */
function HostFavorite({ row, act }: TableRowActionProps) {
  return (
    <Button size="small" type="text" onClick={() => act({ active: row["favorite"] !== true })}>
      {row["favorite"] === true ? "Starred" : "Star"}
    </Button>
  );
}

/**
 * The host's own row actions, registered by name as its toolbar items are:
 * one under the standard name `favorite` REPLACES the standard star, a new
 * name adds an action. A name nothing is registered under is left out.
 */
export const CustomRowActions: Story = {
  render: () => (
    <WidgetStory
      key="custom-row-actions"
      definition={createAntdTable({ rowActions: { favorite: HostFavorite, pin: PinAction } })}
      seed={{ demo: { rows: favoriteRows } }}
      viewModel={{
        ...rowActionsViewModel,
        rowActions: [{ name: "pin", params: { label: "Pin it" } }, { name: "favorite" }, { name: "no-such-action" }],
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    await expect(rowActions(canvasElement, "1").map((action) => action.dataset["name"])).toEqual(["pin", "favorite"]);
    await expect(canvas.queryByRole("button", { name: "Favorite" })).toBeNull();
    await expect(within(rowAction(canvasElement, "2", "favorite")).getByText("Starred")).toBeInTheDocument();
    await userEvent.click(within(rowAction(canvasElement, "2", "pin")).getByRole("button", { name: "Pin it" }));
    // The action says its own name — the one it was listed under — whatever it puts in the detail.
    await expect(store).toHaveTextContent('"name": "pin"');
    await expect(store).toHaveTextContent('"pinned": "2"');
  },
};

const selectionViewModel = {
  inputs: { rows: "demo.rows", selectedKeys: "demo.checked" },
  columns: favoriteColumns,
  rowSelection: "multiple",
  on: {
    "row-selected": [{ set: "demo.opened", from: "key" }],
    "row-action": [{ set: "demo.acted" }],
    "toolbar-action": [{ set: "demo.bulk" }],
  },
};
const rowCheckbox = (canvas: ReturnType<typeof within>, key: string): HTMLElement =>
  canvas.getByRole("checkbox", { name: `Select row ${key}` });

/**
 * ROW SELECTION (doc/ADR/0031-row-selection-and-bulk-actions.md): with
 * `rowSelection: "multiple"` every row has a checkbox at its start and the
 * header one for all the rows held. What is selected is the rows' keys at
 * the `selectedKeys` port — the page's state; the bar says how many, with
 * Clear. A checkbox never opens the row (`row-selected`).
 */
export const RowSelection: Story = {
  render: () => (
    <WidgetStory key="row-selection" definition={antdTable} seed={{ demo: { rows } }} viewModel={selectionViewModel} />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    const all = canvas.getByRole("checkbox", { name: "Select all rows" });
    // Nothing selected: nothing said in the bar.
    await expect(canvas.getByTestId("table-selection")).toHaveAttribute("data-count", "0");
    await expect(all).not.toBeChecked();

    await userEvent.click(rowCheckbox(canvas, "2"));
    await expect(rowCheckbox(canvas, "2")).toBeChecked();
    await expect(canvas.getByTestId("table-selection")).toHaveTextContent("1 selected");
    // (antd keeps a hidden copy of a header for measuring: the one a person sees is found by its role.)
    await expect(all.closest('[data-testid="table-select-all"]')).toHaveAttribute("data-held", "some");
    await expect(canvasElement.querySelector(".ww-table")).toHaveAttribute("data-selected-rows", "1");
    // The page's state — and the row was checked, not opened.
    await waitFor(() => expect(store).toHaveTextContent(/"checked": \[\s*"2"\s*\]/));
    await expect(store).not.toHaveTextContent('"opened"');

    // The header's checkbox: every row held, then none of them.
    await userEvent.click(all);
    await expect(canvas.getByTestId("table-selection")).toHaveTextContent("3 selected");
    await expect(all).toBeChecked();
    // In the order they were selected.
    await waitFor(() => expect(store).toHaveTextContent(/"checked": \[\s*"2",\s*"1",\s*"3"\s*\]/));
    await userEvent.click(all);
    await expect(canvas.getByTestId("table-selection")).toHaveAttribute("data-count", "0");

    // Shift: every row from the last one pressed to this one.
    await userEvent.click(rowCheckbox(canvas, "1"));
    await userEvent.keyboard("{Shift>}");
    await userEvent.click(rowCheckbox(canvas, "3"));
    await userEvent.keyboard("{/Shift}");
    await expect(canvas.getByTestId("table-selection")).toHaveTextContent("3 selected");

    await userEvent.click(canvas.getByRole("button", { name: "Clear" }));
    await expect(canvas.getByTestId("table-selection")).toHaveAttribute("data-count", "0");
    await expect(rowCheckbox(canvas, "1")).not.toBeChecked();
  },
};

/** Without the port bound the table keeps the selection itself — and the page still hears of every change. */
export const RowSelectionUnbound: Story = {
  render: () => (
    <WidgetStory
      key="row-selection-unbound"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        ...selectionViewModel,
        inputs: { rows: "demo.rows" },
        on: { "row-selection-changed": [{ set: "demo.heard", from: "keys" }] },
      }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(rowCheckbox(canvas, "3"));
    await expect(rowCheckbox(canvas, "3")).toBeChecked();
    await expect(canvas.getByTestId("table-selection")).toHaveTextContent("1 selected");
    await waitFor(() => expect(canvas.getByTestId("story-store")).toHaveTextContent(/"heard": \[\s*"3"\s*\]/));
  },
};

/**
 * The standard `button`s — actions a page DESCRIBES, no code of the host's:
 * in a row an icon named by its label (`row-action` with `detail: { id }`),
 * in the bar a tool (`toolbar-action` with `detail: { id }` and the rows
 * selected). A bar button with `needsSelection: true` is a BULK action: it waits
 * for a row to be selected, and its question counts them.
 */
export const ActionButtons: Story = {
  render: () => (
    <WidgetStory
      key="action-buttons"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        ...selectionViewModel,
        rowActions: [
          { name: "button", params: { id: "approve", label: "Approve", icon: "check", pinned: true } },
          { name: "button", params: { id: "remove", label: "Remove", icon: "delete", danger: true, confirm: "Sure?" } },
        ],
        toolbar: [
          { name: "button", params: { id: "export", label: "Export all", icon: "download" } },
          {
            name: "button",
            params: { id: "archive", label: "Archive", needsSelection: true, confirm: "Archive {count} rows?" },
          },
        ],
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    const page = within(canvasElement.ownerDocument.body);
    // A row's buttons, in the order the page lists them.
    await expect(rowActions(canvasElement, "1").map((action) => action.dataset["name"])).toEqual(["button", "button"]);
    const approve = within(rowAction(canvasElement, "1", "button")).getByRole("button", { name: "Approve" });
    // Pinned: in view without a hover.
    await expect(getComputedStyle(rowAction(canvasElement, "1", "button")).opacity).toBe("1");
    await userEvent.click(approve);
    await waitFor(() => expect(store).toHaveTextContent('"id": "approve"'));
    await expect(store).toHaveTextContent('"key": "1"');
    await expect(store).not.toHaveTextContent('"opened"');

    // A question first: the press only asks, OK acts — and never opens the row.
    const remove = canvasElement.querySelector<HTMLElement>('tr[data-row-key="2"] [data-id="remove"]');
    if (remove === null) throw new Error("no remove button");
    await userEvent.click(remove);
    await expect(store).not.toHaveTextContent('"id": "remove"');
    const ok = await page.findByRole("button", { name: "OK" });
    // While its question is open the button says it is pinned — in view whatever the pointer does: the question
    // points at it. Answered, it is under the pointer's rule again.
    await expect(remove).toHaveAttribute("data-pinned", "true");
    await userEvent.click(ok);
    await waitFor(() => expect(remove).toHaveAttribute("data-pinned", "false"));
    await waitFor(() => expect(store).toHaveTextContent('"id": "remove"'));
    await expect(store).toHaveTextContent('"key": "2"');
    await expect(store).not.toHaveTextContent('"opened"');

    // The bar: a tool acts with nothing selected; a bulk action waits for a row.
    const archive = canvas.getByRole("button", { name: "Archive" });
    await expect(archive).toBeDisabled();
    await expect(archive).toHaveAttribute("title", "Select rows first");
    await userEvent.click(canvas.getByRole("button", { name: "Export all" }));
    await waitFor(() => expect(store).toHaveTextContent('"id": "export"'));
    await userEvent.click(rowCheckbox(canvas, "1"));
    await userEvent.click(rowCheckbox(canvas, "3"));
    await expect(archive).toBeEnabled();
    await userEvent.click(archive);
    // The question counts the rows selected.
    await waitFor(() => expect(page.getByText("Archive 2 rows?")).toBeVisible());
    await userEvent.click(await page.findByRole("button", { name: "OK" }));
    await waitFor(() => expect(store).toHaveTextContent('"id": "archive"'));
    await expect(store).toHaveTextContent(/"keys": \[\s*"1",\s*"3"\s*\]/);
  },
};

/**
 * The standard `menu` — THREE DOTS in a row, opening a menu of actions the
 * page describes (what a row has no room to show as icons). Under the
 * pointer the dots say what they are in a tip — "More actions", or the
 * `label` the page gave; a PRESS opens the menu and a press closes it, as
 * does a press anywhere outside it. An item chosen is `row-action` with
 * `name: "menu"` and `detail: { id }` — after its question, when it has one.
 */
export const RowMenu: Story = {
  render: () => (
    <WidgetStory
      key="row-menu"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        ...selectionViewModel,
        rowActions: [
          { name: "button", params: { id: "approve", label: "Approve", icon: "check", pinned: true } },
          {
            name: "menu",
            params: {
              pinned: true,
              items: [
                { id: "archive", label: "Archive", icon: "download" },
                { id: "remove", label: "Remove", icon: "delete", danger: true, confirm: "Remove it?" },
              ],
            },
          },
        ],
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    const page = within(canvasElement.ownerDocument.body);
    const offered = () => page.queryAllByRole("menuitem").map((item) => item.textContent);
    const dots = within(rowAction(canvasElement, "2", "menu")).getByRole("button", { name: "More actions" });
    // Under the pointer: the tip, and no menu.
    await userEvent.hover(dots);
    await expect(await page.findByRole("tooltip")).toHaveTextContent("More actions");
    await expect(offered()).toEqual([]);
    // A press opens the menu — the dots stay in view for it, the tip steps aside — and a press closes it.
    await userEvent.click(dots);
    await waitFor(() => expect(offered()).toEqual(["Archive", "Remove"]));
    await expect(dots).toHaveAttribute("aria-expanded", "true");
    await expect(dots).toHaveAttribute("data-pinned", "true");
    await waitFor(() => expect(page.queryByRole("tooltip")).toBeNull());
    await userEvent.click(dots);
    await waitFor(() => expect(offered()).toEqual([]));
    // Open, it closes at a press anywhere outside it.
    await userEvent.click(dots);
    await waitFor(() => expect(offered()).toEqual(["Archive", "Remove"]));
    await userEvent.click(store);
    await waitFor(() => expect(offered()).toEqual([]));
    // Nothing of that acted, or opened the row.
    await expect(store).not.toHaveTextContent('"acted"');
    await expect(store).not.toHaveTextContent('"opened"');

    // An item chosen: the page hears which, of which row.
    await userEvent.click(dots);
    await userEvent.click(await page.findByRole("menuitem", { name: /Archive/ }));
    await waitFor(() => expect(store).toHaveTextContent('"id": "archive"'));
    await expect(store).toHaveTextContent('"name": "menu"');
    await expect(store).toHaveTextContent('"key": "2"');
    await waitFor(() => expect(offered()).toEqual([]));

    // An item with a question: the choice only asks — where the dots are —, Cancel acts on nothing, OK acts.
    await userEvent.click(dots);
    await userEvent.click(await page.findByRole("menuitem", { name: /Remove/ }));
    await waitFor(() => expect(page.getByText("Remove it?")).toBeVisible());
    // The dots stay in view while they are asked about.
    await expect(dots).toHaveAttribute("data-pinned", "true");
    await userEvent.click(page.getByRole("button", { name: "Cancel" }));
    // (A closed question stays on the page, out of sight: its buttons are what is gone for a reader.)
    await waitFor(() => expect(page.queryByRole("button", { name: "Cancel" })).toBeNull());
    await expect(store).not.toHaveTextContent('"id": "remove"');
    await userEvent.click(dots);
    await userEvent.click(await page.findByRole("menuitem", { name: /Remove/ }));
    await userEvent.click(await page.findByRole("button", { name: "OK" }));
    await waitFor(() => expect(store).toHaveTextContent('"id": "remove"'));
    await expect(store).not.toHaveTextContent('"opened"');
  },
};

/**
 * A row's menu NAMED BY THE PAGE (`label`), and — without `pinned` — in view
 * only with its row under the pointer, like every row action.
 */
export const RowMenuNamed: Story = {
  render: () => (
    <WidgetStory
      key="row-menu-named"
      definition={antdTable}
      seed={{ demo: { rows } }}
      viewModel={{
        ...selectionViewModel,
        moreActionsText: "Column actions",
        rowActions: [
          { name: "menu", params: { label: "Invoice actions", items: [{ id: "archive", label: "Archive" }] } },
        ],
      }}
    />
  ),
  play: async ({ canvas, canvasElement, userEvent }) => {
    const page = within(canvasElement.ownerDocument.body);
    const dots = within(rowAction(canvasElement, "1", "menu")).getByRole("button", { name: "Invoice actions" });
    // Not pinned: out of sight until its row is under the pointer.
    await expect(dots).toHaveAttribute("data-pinned", "false");
    await userEvent.hover(dots);
    await expect(await page.findByRole("tooltip")).toHaveTextContent("Invoice actions");
    // The column menu's dots say what the table's setting says.
    await userEvent.unhover(dots);
    await userEvent.click(canvas.getByRole("button", { name: "Columns" }));
    await userEvent.hover(await page.findByRole("button", { name: "Actions of Name" }));
    await waitFor(() => expect(page.getAllByRole("tooltip").map((tip) => tip.textContent)).toContain("Column actions"));
  },
};

/** A tool of the HOST's own that acts on the selection: it is handed the rows selected, `act` and `clearSelection`. */
function AssignItem({ selection, act, clearSelection }: TableToolbarItemProps) {
  return (
    <Button
      size="small"
      disabled={selection.keys.length === 0}
      onClick={() => {
        act({ to: "me", names: selection.rows.map((row) => row["name"]) });
        clearSelection();
      }}
    >
      Assign {selection.keys.length} to me
    </Button>
  );
}

export const CustomBulkAction: Story = {
  render: () => (
    <WidgetStory
      key="custom-bulk-action"
      definition={createAntdTable({ toolbar: { assign: AssignItem } })}
      seed={{ demo: { rows } }}
      viewModel={{ ...selectionViewModel, toolbar: [{ name: "assign" }] }}
    />
  ),
  play: async ({ canvas, userEvent }) => {
    const store = canvas.getByTestId("story-store");
    await userEvent.click(rowCheckbox(canvas, "2"));
    await userEvent.click(canvas.getByRole("button", { name: "Assign 1 to me" }));
    await waitFor(() => expect(store).toHaveTextContent('"name": "assign"'));
    await expect(store).toHaveTextContent('"to": "me"');
    await expect(store).toHaveTextContent('"Smoke"');
    // The tool cleared the selection itself.
    await expect(canvas.getByTestId("table-selection")).toHaveAttribute("data-count", "0");
    await expect(canvas.getByRole("button", { name: "Assign 0 to me" })).toBeDisabled();
  },
};
