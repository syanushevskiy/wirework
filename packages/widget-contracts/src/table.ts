/**
 * `table` contract — rows of records from the store, in columns. GENERIC: it
 * knows nothing about what a row is (it replaced a runs-only table).
 *
 * - The rows are an ARRAY OF OBJECTS at the `rows` port.
 * - Each row's identity is the value of its `rowKey` property (default
 *   "id") — never its position, so a re-sorted or re-fetched page keeps
 *   rows apart. A row without that property falls back to its position.
 * - Columns are `{ title, property, cell?, filter?, sortable? }`, the
 *   property a dot path into the row ("status.state"), the cell how its
 *   value is shown (table-cell.ts: text, a tag, a link, or a renderer the
 *   host registered). `filter` says what the column can be filtered by —
 *   a list of values, or free text — and `sortable` that the server sorts
 *   by it: DATA a loader derives from the server's description. They come
 *   from the optional `columns` port — a store path, so a host can load
 *   them (a table the server describes) — and fall back to the `columns`
 *   setting. Without either, one column per top-level field of the first
 *   row.
 * - With the `headerFilters` setting on (off here, on for `infinite-table`),
 *   a column's `filter` is offered IN ITS HEADER — a list of values to pick
 *   several of (every pick filters at once; Reset clears, Done closes),
 *   or, for free text, a search icon opening a box to type in — and a
 *   `sortable` column sorts on a header click: ascending, descending, then
 *   not at all. What is chosen is CONTROLLED: the values at the `filterIn`
 *   port (`{ <property>: [values] }`, the filter bar's shape), the texts at
 *   `filterLike` (`{ <property>: "text" }`), the order at `orderBy`
 *   (`{ <property>: "ASC" | "DESC" }`). Every change EMITS `filter-changed`
 *   with both filters, whole — empty ones left out, so they go into a
 *   request as they are — or `sort-changed` with the whole order; the
 *   reactions write them back and re-request.
 * - With the `filterRow` setting on, a column's `filter` is a control UNDER
 *   its header, always in view (doc/ADR/0016-table-filters-and-cards.md): a search
 *   field with a search icon for free text — Enter or leaving the field
 *   applies it —, a list of values to pick otherwise. It reads the same
 *   `filterIn` / `filterLike` ports and emits the same `filter-changed`, so
 *   the header dropdowns, a filter bar and the row are views of one choice.
 * - A column whose `filter` is `{ kind: "dates" }` — a DATE column — is
 *   filtered by a PERIOD: its header's icon (a calendar) opens a start and
 *   an end, either of which may stay open — each a date AND a time by
 *   default (the text ISO with the offset), a whole day (`YYYY-MM-DD`) when
 *   the filter says `time: false`. What is chosen is read from
 *   the `filterBetween` port (`{ <property>: [from, to] }`, the dates as
 *   the date widgets' text) and travels in the same `filter-changed`, so a
 *   page stores it like the other two: `{ set: "<into>.filterBetween",
 *   from: "filterBetween" }`.
 * - With the `columnMenu` setting on (the default), a button above the table opens the
 *   COLUMN MENU: every column with a checkbox (shown or hidden), in an
 *   order the user changes by dragging, a way to PIN it to the table's
 *   left or right edge — it stays in view there while the others scroll
 *   sideways; the pinned ones stand first (left) and last (right), in the
 *   table and in the menu —, and Reset, which brings back the columns as
 *   configured. A column that says `required: true` is listed and cannot be
 *   hidden (whatever a stored state says); it can still be moved and
 *   pinned. What the user chose is the COLUMN STATE (`{ order, hidden,
 *   pinned? }`, by property; nothing in them = as configured). WHERE
 *   it lives is configuration: bound, the `columnState` port — a store
 *   path, so the host keeps it where it keeps anything; unbound, the
 *   browser's local storage under `columnStateKey` (or a key made from the
 *   `rows` path), so it is still there after a reload. Every change EMITS
 *   `columns-changed` with the whole state, written back to the port by
 *   default. The state only shows and orders what the table already has:
 *   a column it does not name stands after the ones it does, shown.
 * - The TOOLBAR (the `toolbar` setting) is a row of tools above the table,
 *   beside the column menu's button: a list of `{ name, params? }`, each
 *   NAME an item the implementation knows — as a custom cell's name is a
 *   renderer. Two are standard: `reset-filters` EMITS `filter-changed` with
 *   nothing chosen (disabled while nothing is), and `refresh` EMITS
 *   `refresh` — the reaction asks for the rows again (`{ call:
 *   "table-view/load", with: { into } }`). A HOST registers items of its
 *   own by name, and one registered under a standard name REPLACES it — its
 *   own refresher under `refresh`.
 * - The bar above the table has a TITLE at its left (the `title` setting)
 *   and FILTERS OF THE TABLE'S OWN before the tools (the `filters` setting,
 *   or the `filters` port when a server describes them): a list of `{ id,
 *   label?, kind?, options? }` — the filter bar's definitions, plus a kind:
 *   a list of `values` (the default), free `text`, or a period of `dates`.
 *   They are filters of the LIST, not of a column — the id may be a
 *   property no column shows —, always in view, and one choice with the
 *   headers: they read the same `filterIn` / `filterLike` / `filterBetween`
 *   ports and emit the same `filter-changed`. The filters and the tools
 *   stand at the bar's RIGHT edge, or straight after the title with
 *   `toolbarAlign: "left"`. Exposed as `data-align` on the bar.
 * - WHEN IT SHOWS THAT IT IS LOADING is the `loadingIndicator` setting:
 *   `always` (the default) whenever the `loading` port says so; `first`
 *   only until the first answer — from the moment the table appears, never
 *   saying it is empty meanwhile (`data-waiting`) —, every later fetch
 *   showing nothing: the rows held stay until the new ones replace them.
 * - A table SCROLLS SIDEWAYS when its box is narrower than its columns need:
 *   a column is `COLUMN_WIDTH.default` (110) px wide, an id column
 *   (`isIdColumn`: the rows' key, or a property named like one) 88, unless
 *   it says its own `width`; the sum over the columns shown (`tableWidth`)
 *   is the least the table needs. In a wider box it stretches to fill it.
 * - A cell is ONE LINE: what does not fit its column is cut with an ellipsis
 *   and the cell's `title` says it whole. The `wrapCells` setting lets the
 *   text wrap instead.
 * - CELLS ARE SELECTED as in a spreadsheet (the `cellSelection` setting,
 *   on by default): a click selects a cell, a drag from it — or from the
 *   small square at the selection's bottom-right corner — or a Shift+click
 *   a RECTANGLE of cells. A right click opens a menu: Copy and Copy with
 *   headers put the rectangle on the clipboard, a line per row, the cells
 *   tab-separated (Ctrl/Cmd+C copies too) and EMIT `cells-copied`; Export
 *   as CSV saves EVERY row the table holds, in the columns shown, as
 *   `<exportName>.csv` and EMITS `rows-exported`. What a cell copies is its
 *   text — a tag's too — and for a LINK cell the address it leads to. A
 *   link cell that says `contextMenu: "browser"` keeps the right click ON
 *   ITS LINK for the browser's own menu ("Open link in new tab"); beside
 *   the link the cell opens the table's menu as every cell does.
 * - ROW ACTIONS (the `rowActions` setting, doc/ADR/0020-row-actions.md) are
 *   tools of ONE row: a list of `{ name, params? }`, each NAME a component
 *   the implementation knows — the standard `favorite`, a star — or the
 *   host registered. They stand in a column of their own at the START of
 *   the row, which is no data column (not in the column menu, the cell
 *   selection, Copy or the export), and show while the pointer is over the
 *   row or the focus inside it; one that says something about the row as it
 *   is — a row that IS a favourite — stays in view. Using one EMITS
 *   `row-action` with its name, the row's key, the row and its own detail;
 *   the table stores nothing, the reaction calls the action that does it.
 *   The standard `button` is an action that needs no code: `params: { id,
 *   label, icon?, danger?, confirm?, pinned? }`, emitting `detail: { id }`.
 * - ROWS ARE SELECTED WITH CHECKBOXES (the `rowSelection` setting,
 *   `multiple`; doc/ADR/0031-row-selection-and-bulk-actions.md): a checkbox
 *   at the start of every row — in the row actions' column, before them —
 *   and one in its header for every row the table HOLDS (all, some, none);
 *   Shift+click takes the rows between. What is selected is the rows' KEYS at
 *   the `selectedKeys` port — the page's state, so a page clears it, keeps
 *   it or reads it anywhere; unbound, the table keeps it itself. Every
 *   change EMITS `row-selection-changed` with all the keys and the rows of them
 *   it holds, written back by default. The bar says how many rows are
 *   selected, with Clear. A key stays selected while its row is not held (a
 *   windowed list moved on, a filter); the page clears what it acted on.
 * - A BULK ACTION is a toolbar item that acts on the selection: the standard
 *   `button` with `needsSelection: true` (it cannot be pressed while no row is
 *   selected), or a host's item, which is handed the selection and `act`.
 *   Either EMITS `toolbar-action` with the item's name, its detail and the
 *   keys and rows selected; the reaction calls the action that does it.
 * - A click on a row EMITS `row-selected` with the row's key and the row
 *   itself, so a reaction stores either (`from: "key"`, `from: "row.name"`).
 *   It is the row OPENED, not checked: a checkbox never emits it.
 * - A plain click on a LINK cell EMITS `link-clicked` with the address
 *   instead (never `row-selected`): the reaction calls the host's navigation
 *   (`{ call: "nav/follow" }`). A modifier or middle click is the browser's
 *   (a new tab), as the link carries its real address.
 * - A ROW MAY BE ITS LINK (the `rowLink` setting: the property of a column
 *   whose cell is a link): a plain click anywhere on the row — and Enter on
 *   it — then EMITS `row-selected` and, after it, `link-clicked` with that
 *   column's address for the row, as a click on the link itself does.
 * - CELLS MAY WAIT FOR A KEY (the `cellSelectionKey` setting, `modifier`):
 *   a press selects cells only while Command (macOS) or Ctrl / the Windows
 *   key is held — Shift reaches from the selection's first cell as ever —,
 *   and such a press is the cells' alone, never the row's; a plain click is
 *   then the row's alone. What a table whose rows are links wants.
 * - When the table APPEARS it emits `load`, once: the moment to fetch its
 *   data. The table itself never fetches — the reaction calls an action
 *   (`{ call: "table-view/load", with: { url, into } }`), which writes the
 *   rows where the table reads them.
 *
 * Implementations render a table and expose each row's key as
 * `data-row-key`, each cell's property as `data-property` and its kind as
 * `data-cell`; a tag cell exposes its tone as `data-tone`; the filter
 * trigger of a values column shows a filter icon, that of a text column a
 * SEARCH icon; a control of the filter row is `data-testid="table-filter"`
 * with its column's title as `data-column`, what is chosen as `data-values`
 * and the role searchbox or combobox, named "Filter <title>"; the column
 * menu's button reads and is named "Columns", each column in it a checkbox
 * named by its title — disabled for a required column — with two toggle
 * buttons, "Pin <title> to the left" and "… to the right" (`aria-pressed`),
 * and Reset a button, disabled while nothing is changed; the toolbar is a toolbar named "Table tools", each item in it
 * `data-testid="table-toolbar-item"` with its name as `data-name`, the
 * standard ones buttons named "Reset filters" and "Reload". They emit `load` AFTER mounting — once the page has bound
 * its reactions — and only once per mount (React's StrictMode mounts twice).
 */
import { z } from "zod";
import { defineContract, KEBAB_NAME, type WidgetEvents, type WidgetIO } from "@wirework/schema";
import { dateRangeSchema } from "./date-range";
import { filterValuesSchema } from "./filter-bar";
import { choiceOptionsSchema } from "./select";
import { appPathSchema, tableCellSchema } from "./table-cell";

/** Free text per column, the request's `filterLike`. */
export const searchValuesSchema = z.record(z.string(), z.string());
export type SearchValues = z.infer<typeof searchValuesSchema>;

/** The sort order per column, the request's `orderBy`. */
export const columnOrderSchema = z.record(z.string(), z.enum(["ASC", "DESC"]));
export type ColumnOrder = z.infer<typeof columnOrderSchema>;

/** A PERIOD per column, the request's `filterBetween`: [from, to] as the date widgets' text, either end "" for open. */
export const periodValuesSchema = z.record(z.string(), dateRangeSchema);
export type PeriodValues = z.infer<typeof periodValuesSchema>;

/**
 * What a column can be filtered by: one or more of a list of VALUES (the
 * request's `filterIn`), free TEXT the user types (`filterLike`), or — a
 * date column — a PERIOD, a start and an end date (`filterBetween`): the
 * three groups of the view table API a header can ask for.
 */
export const columnFilterSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("values"), options: choiceOptionsSchema }).strict(),
  z.object({ kind: z.literal("text") }).strict(),
  /** A period: each end a date AND a time (ISO with the offset) — or, with `time: false`, a whole day (`YYYY-MM-DD`). */
  z.object({ kind: z.literal("dates"), time: z.boolean().optional() }).strict(),
]);
export type ColumnFilter = z.infer<typeof columnFilterSchema>;

export const tableColumnSchema = z
  .object({
    /** Header text. */
    title: z.string(),
    /** Dot path into the row ("name", "status.state"). */
    property: z.string().min(1),
    /** How the value is shown; text when absent. */
    cell: tableCellSchema.optional(),
    /** What the column can be filtered by; nothing when absent. */
    filter: columnFilterSchema.optional(),
    /** Whether the server sorts by this column; not when absent. */
    sortable: z.boolean().optional(),
    /** The column's width in pixels; without it `columnWidth` decides (110, an id column 88). */
    width: z.number().int().min(20).optional(),
    /** A column the table always shows: the column menu lists it, and cannot hide it. */
    required: z.boolean().optional(),
  })
  .strict();
export type TableColumn = z.infer<typeof tableColumnSchema>;

/** A column's width in pixels unless it says its own: an id column's, and everything else's. */
export const COLUMN_WIDTH = { id: 88, default: 110 } as const;

/** Whether a column holds an identity: the rows' key, or a property named like one ("id", "run.id", "user_id", "ownerId"). */
export const isIdColumn = (property: string, rowKey: string): boolean =>
  property === rowKey || /(^|[._-])id$/i.test(property) || /[a-z0-9]Id$/.test(property);

/** The width of one column, in pixels: its own, or the default for what it holds. */
export const columnWidth = (column: Pick<TableColumn, "property" | "width">, rowKey: string): number =>
  column.width ?? (isIdColumn(column.property, rowKey) ? COLUMN_WIDTH.id : COLUMN_WIDTH.default);

/**
 * The least width a table needs, in pixels: the sum of its columns' widths.
 * A table in a narrower box SCROLLS sideways; in a wider one it stretches to
 * fill it.
 */
export const tableWidth = (columns: Pick<TableColumn, "property" | "width">[], rowKey: string): number =>
  columns.reduce((sum, column) => sum + columnWidth(column, rowKey), 0);

/** The edge of the table a column is pinned to: it stays in view there while the others scroll sideways. */
export const COLUMN_PINS = ["left", "right"] as const;
export type ColumnPin = (typeof COLUMN_PINS)[number];

/**
 * What the user made of the columns in the column menu, by property: the
 * order they stand in (empty = as configured), the ones hidden, and the
 * ones pinned to an edge (absent = none; a state without it is the state
 * every table kept before pinning existed).
 */
export const columnStateSchema = z
  .object({
    order: z.array(z.string()).default([]),
    hidden: z.array(z.string()).default([]),
    pinned: z.record(z.string(), z.enum(COLUMN_PINS)).optional(),
  })
  .strict();
export type ColumnState = z.infer<typeof columnStateSchema>;

/**
 * One item of the TOOLBAR above a table: the name an implementation — or
 * the host — registered it under, and `params` passed to it as they are.
 */
export const toolbarItemSchema = z
  .object({
    name: z.string().min(1),
    params: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type ToolbarItem = z.infer<typeof toolbarItemSchema>;

/**
 * One FILTER of the bar above a table: what it filters by (`id`, a property
 * of the rows — a column's, or one no column shows), its label (else the
 * id), and what it offers — a list of `values` (the default; the filter
 * bar's definition is one), free `text`, or a period of `dates`.
 */
export const tableFilterSchema = z
  .object({
    id: z.string().min(1),
    label: z.string().optional(),
    kind: z.enum(["values", "text", "dates"]).default("values"),
    /** What a list of values offers; nothing for the other kinds. */
    options: choiceOptionsSchema.default([]),
    /** A period of `dates`: false for whole days; otherwise each end is a date and a time. */
    time: z.boolean().optional(),
  })
  .strict();
export type TableFilter = z.infer<typeof tableFilterSchema>;

/** The toolbar items every implementation has. */
export const TOOLBAR_ITEMS = ["reset-filters", "refresh", "button"] as const;

/**
 * Which key a press needs to select CELLS: none — a plain press selects —, or a modifier held: Command on macOS,
 * Ctrl or the Windows key elsewhere.
 */
export const CELL_SELECTION_KEYS = ["none", "modifier"] as const;
export type CellSelectionKey = (typeof CELL_SELECTION_KEYS)[number];

/** How rows are SELECTED with a checkbox: not at all, or several at once. */
export const ROW_SELECTION_MODES = ["none", "multiple"] as const;
export type RowSelectionMode = (typeof ROW_SELECTION_MODES)[number];

/** The rows selected with their checkboxes: their keys, in the order they were selected. */
export const selectedKeysSchema = z.array(z.string());

/** The icons a standard `button` — a row's or the bar's — may name; each implementation draws them its own way. */
export const ACTION_ICONS = [
  "check",
  "close",
  "delete",
  "edit",
  "reload",
  "download",
  "send",
  "play",
  "stop",
  "copy",
  "eye",
  "flag",
] as const;
export type ActionIcon = (typeof ACTION_ICONS)[number];

/** What both standard `button`s — a row action's and a toolbar item's — take as `params`. */
const actionButton = {
  id: z
    .string()
    .regex(KEBAB_NAME, "A button's id is kebab-case")
    .describe('What the button is, in the event it emits: detail.id ("approve")'),
  label: z.string().min(1).describe("Its words: the text in the bar, the name and the tip of a row's icon"),
  icon: z.enum(ACTION_ICONS).optional().describe("Its icon, by name"),
  danger: z.boolean().default(false).describe("Shown as a dangerous action"),
  confirm: z.string().optional().describe("A question asked before the press counts; the event is emitted on OK"),
};

/**
 * The standard ROW ACTION `button`: an action on a row that needs no code of
 * its own — an icon the page describes. A press emits `row-action` with
 * `name: "button"` and `detail: { id }`.
 */
export const rowButtonSchema = z
  .object({
    ...actionButton,
    pinned: z.boolean().default(false).describe("In view on every row, not only under the pointer"),
  })
  .strict();
export type RowButton = z.infer<typeof rowButtonSchema>;

/**
 * The standard TOOLBAR ITEM `button`: a tool of the bar that needs no code of
 * its own. A press emits `toolbar-action` with `name: "button"`, `detail:
 * { id }` and the rows selected. With `needsSelection` it is a BULK action:
 * it cannot be pressed while no row is selected, and `{count}` in its
 * `confirm` is how many are.
 */
export const toolbarButtonSchema = z
  .object({
    ...actionButton,
    needsSelection: z
      .boolean()
      .default(false)
      .describe("A bulk action: it acts on the rows selected, and cannot be pressed while none is"),
  })
  .strict();
export type ToolbarButton = z.infer<typeof toolbarButtonSchema>;

/** What three dots say they are — their tip — unless the page says otherwise. */
export const MORE_ACTIONS = "More actions";

/**
 * The standard ROW ACTION `menu`: THREE DOTS at the row's start that open a
 * menu of actions the page describes — for the actions a row has no room to
 * show as icons. The dots say what they are in a tip while the pointer is
 * over them (`label`, "More actions" unless the page says otherwise); a
 * press opens the menu and a press closes it, as does a press anywhere
 * outside it. An item chosen emits `row-action` with `name: "menu"` and
 * `detail: { id }` — after its question, when it has one (`confirm`).
 */
export const rowMenuSchema = z
  .object({
    label: z.string().min(1).default(MORE_ACTIONS).describe("The three dots' name and their tip under the pointer"),
    items: z
      .array(z.object(actionButton).strict())
      .min(1)
      .describe('The actions the menu offers, in order: [{ "id": "archive", "label": "Archive", "icon": "delete" }]'),
    pinned: z.boolean().default(false).describe("In view on every row, not only under the pointer"),
  })
  .strict()
  .superRefine((menu, context) => {
    // An item is told from another by its id alone: the event carries nothing else of it.
    menu.items.forEach((item, index) => {
      if (menu.items.findIndex((other) => other.id === item.id) === index) return;
      context.addIssue({ code: "custom", path: ["items", index, "id"], message: `Two items are "${item.id}"` });
    });
  });
export type RowMenu = z.infer<typeof rowMenuSchema>;

/**
 * A list's entries under a STANDARD name that takes params — `button`, a
 * row's `menu` — are held to that name's params WHERE THE PAGE IS CHECKED —
 * at boot, at Import, in a builder — and not only where they render: a page
 * that describes a button wrongly (no id, an icon nobody draws, a misspelt
 * key) is refused with the reason, never shown with the button silently
 * missing. The name means these params, whoever draws it: a host that
 * registers its own item under the name takes the same.
 */
const paramsChecked =
  (schemas: Readonly<Record<string, z.ZodTypeAny>>) =>
  (entries: { name: string; params?: Record<string, unknown> | undefined }[], context: z.RefinementCtx): void =>
    entries.forEach((entry, index) => {
      const schema = Object.hasOwn(schemas, entry.name) ? schemas[entry.name] : undefined;
      const read = schema?.safeParse(entry.params ?? {});
      if (read === undefined || read.success) return;
      for (const issue of read.error.issues) context.addIssue({ ...issue, path: [index, "params", ...issue.path] });
    });

/**
 * One ROW ACTION (doc/ADR/0020-row-actions.md): the name an implementation —
 * or the host — registered it under, and `params` passed to it as they are.
 */
export const rowActionSchema = z
  .object({
    name: z.string().regex(KEBAB_NAME, "A row action's name is kebab-case"),
    params: z.record(z.string(), z.unknown()).optional(),
  })
  .strict();
export type RowAction = z.infer<typeof rowActionSchema>;

/** The row actions every implementation has. */
export const ROW_ACTIONS = ["favorite", "button", "menu"] as const;

export const tableRowsSchema = z.array(z.record(z.string(), z.unknown()));
export type TableRow = z.infer<typeof tableRowsSchema>[number];

/** What a ROW ACTION emits: which action, on which row, and what the action says about it (shared by every table kind). */
export const tableRowActionEvents = {
  "row-action": {
    description:
      "Fired when a row action is used (the rowActions setting); carries the action's name, the row's key, the row and the action's own detail — the standard \"favorite\" says { active: <the state asked for> }. Call the action that does it",
    payload: z.object({
      name: z.string(),
      key: z.string(),
      row: z.record(z.string(), z.unknown()),
      detail: z.record(z.string(), z.unknown()),
    }),
    primary: "key",
  },
} satisfies WidgetEvents;

/**
 * What every table kind READS — shared with `infinite-table`, which adds
 * ports of its own, so a loader pointed at one root fills either.
 */
export const tablePorts = {
  rows: {
    description: "Store path holding the rows (an array of objects)",
    value: tableRowsSchema,
    default: [],
    // A generated path ends in `data`, not `rows`: loaders put rows at
    // `<into>.data` (next to `.columns` and `.loading`, which already
    // match), so a loader pointed at `<page>.table` fills this table.
    suggestedName: "data",
  },
  loading: {
    description: "Store path that is true while rows are being fetched (optional; shows a spinner over them)",
    value: z.boolean(),
    required: false,
    default: false,
  },
  columns: {
    description:
      "Store path holding the columns [{ title, property }] (optional; falls back to the setting) — for a table the SERVER describes",
    value: z.array(tableColumnSchema),
    required: false,
  },
  selectedKeys: {
    description:
      'Store path holding the keys of the rows selected with their checkboxes, ["1", "7"] (optional; with the rowSelection setting — unbound, the table keeps the selection itself and the page only hears of it. BIND IT on a page that acts on the selection: only what is at a store path can be cleared by a reaction or an action)',
    value: selectedKeysSchema,
    required: false,
  },
} satisfies WidgetIO["inputs"];

/** What a table's HEADERS read when they filter and sort: the choice, controlled (shared by every table kind). */
export const tableHeaderPorts = {
  filterIn: {
    description: "Store path holding the values chosen in the headers, { <property>: [values] } (optional)",
    value: filterValuesSchema,
    required: false,
    default: {},
  },
  filterLike: {
    description: "Store path holding the texts searched for in the headers, { <property>: text } (optional)",
    value: searchValuesSchema,
    required: false,
    default: {},
  },
  filterBetween: {
    description:
      "Store path holding the periods chosen in the headers of date columns, { <property>: [from, to] } (optional)",
    value: periodValuesSchema,
    required: false,
    default: {},
  },
  orderBy: {
    description: 'Store path holding the sort order, { <property>: "ASC" | "DESC" } (optional)',
    value: columnOrderSchema,
    required: false,
    default: {},
  },
} satisfies WidgetIO["inputs"];

/** The FILTERS of the bar above a table, when the store holds them — a server describes them (shared by every table kind). */
export const tableFilterPorts = {
  filters: {
    description:
      "Store path holding the filters shown above the table, [{ id, label?, kind?, options? }] (optional; falls back to the setting)",
    value: z.array(tableFilterSchema),
    required: false,
  },
} satisfies WidgetIO["inputs"];

/** Where the COLUMN MENU's state lives when the host keeps it (shared by every table kind); unbound, local storage. */
export const tableColumnPorts = {
  columnState: {
    description:
      "Store path holding the column menu's state, { order: [properties], hidden: [properties] } (optional; unbound, the browser's local storage keeps it)",
    value: columnStateSchema,
    required: false,
  },
} satisfies WidgetIO["inputs"];

/** What the COLUMN MENU emits: the whole state (shared by every table kind). */
export const tableColumnEvents = {
  "columns-changed": {
    description:
      "Fired when the user shows, hides or reorders columns in the column menu, or resets them; carries the whole state { order, hidden }",
    payload: z.object({ columnState: columnStateSchema }),
    // The state is what the table itself reads: written back by default when the port is bound.
    primary: "columnState",
    writesBack: "columnState",
  },
} satisfies WidgetEvents;

/** What the TOOLBAR emits beside the headers' `filter-changed` (shared by every table kind). */
export const tableToolbarEvents = {
  refresh: {
    description:
      "Fired when the toolbar's refresh item is used — call the action that asks for the rows again (table-view/load with into)",
    payload: z.object({}),
  },
  "toolbar-action": {
    description:
      "Fired when a tool of the bar acts — the standard \"button\" (detail: { id }), or a host's item calling act; carries the item's name, its detail, and the rows selected with their checkboxes: their keys, and the rows of them the table holds (both empty without a selection). Call the action that does it",
    payload: z.object({
      name: z.string(),
      detail: z.record(z.string(), z.unknown()),
      keys: selectedKeysSchema,
      rows: tableRowsSchema,
    }),
    primary: "keys",
  },
} satisfies WidgetEvents;

/** What the CELL SELECTION's menu emits: what was copied, what was exported (shared by every table kind). */
export const tableCellEvents = {
  "cells-copied": {
    description:
      "Fired when the selected cells are copied (the context menu's Copy or Copy with headers, or Ctrl/Cmd+C); carries the text put on the clipboard — a line per row, the cells tab-separated — and its size",
    payload: z.object({
      text: z.string(),
      rows: z.number().int().min(0),
      columns: z.number().int().min(0),
      headers: z.boolean(),
    }),
    primary: "text",
  },
  "rows-exported": {
    description:
      "Fired when the context menu's Export as CSV saved the rows the table holds; carries the file's name and its size",
    payload: z.object({ file: z.string(), rows: z.number().int().min(0), columns: z.number().int().min(0) }),
    primary: "file",
  },
} satisfies WidgetEvents;

/** What a table's HEADERS emit: the whole filter choice, the whole order (shared by every table kind). */
export const tableHeaderEvents = {
  "filter-changed": {
    description:
      "Fired when a header filter changes, with everything chosen: filterIn { <property>: [values] }, filterLike { <property>: text } and filterBetween { <property>: [from, to] } (empty ones left out)",
    payload: z.object({
      filterIn: filterValuesSchema,
      filterLike: searchValuesSchema,
      filterBetween: periodValuesSchema,
    }),
    primary: "filterIn",
  },
  "sort-changed": {
    description:
      'Fired when a header is clicked to sort, with the whole order: { <property>: "ASC" | "DESC" } ({} = none)',
    payload: z.object({ orderBy: columnOrderSchema }),
    primary: "orderBy",
  },
} satisfies WidgetEvents;

/** What every table kind EMITS: its appearance, a row click, a link click. */
export const tableEvents = {
  load: {
    description: "Fired once when the table appears — call the action that loads its data",
    payload: z.object({}),
  },
  "row-selected": {
    description: "Fired when the user clicks a row; carries its key and the row",
    payload: z.object({ key: z.string(), row: z.record(z.string(), z.unknown()) }),
    primary: "key",
  },
  "row-selection-changed": {
    description:
      "Fired when rows are selected or deselected with their checkboxes (the rowSelection setting); carries the keys of every row selected and the rows of them the table holds",
    payload: z.object({ keys: selectedKeysSchema, rows: tableRowsSchema }),
    // What is selected is state the table itself reads: written back by default when the port is bound.
    primary: "keys",
    writesBack: "selectedKeys",
  },
  "link-clicked": {
    description: "Fired when the user clicks a link cell; carries the address — call nav/follow",
    payload: z.object({
      href: appPathSchema,
      key: z.string(),
      property: z.string(),
      row: z.record(z.string(), z.unknown()),
    }),
    primary: "href",
  },
} satisfies WidgetEvents;

/** The settings every table kind has. */
export const tableSettings = {
  columns: z
    .array(tableColumnSchema)
    .default([])
    .describe(
      'Columns { title, property, cell? }; empty = one per field of the first row. cell: { "kind": "tag", "tones": { "Failed": "danger" } } or { "kind": "link", "to": "/demo/runs/{id}" } — with "contextMenu": "browser" a right click on the link opens the browser\'s own menu (Open link in new tab) instead of the table\'s',
    ),
  rowKey: z.string().min(1).default("id").describe("Row property holding each row's stable identity"),
  emptyText: z.string().default("No rows").describe("Shown when there are no rows"),
  headerFilters: z
    .boolean()
    .default(false)
    .describe("Offer each column's filter and sorting in its header (what the column's filter and sortable say)"),
  filterRow: z
    .boolean()
    .default(false)
    .describe(
      "Show each column's filter IN the table, under its header: a search field for text, a list of values otherwise — always visible, so the table says what it shows",
    ),
  columnMenu: z
    .boolean()
    .default(true)
    .describe(
      "Offer the column menu above the table: show, hide, reorder and pin the columns, and Reset to bring them back as configured. With it a column is also moved by dragging its header; without it the order cannot change",
    ),
  title: z.string().default("").describe("The table's title, shown above it at the left; empty = none"),
  filters: z
    .array(tableFilterSchema)
    .default([])
    .describe(
      'Filters of the table\'s own, shown above it and always in view: [{ "id": "reference", "label": "Reference", "kind": "text" }] — kind "values" (with options: [{ value, label? }]), "text" or "dates". They filter by the same filterIn / filterLike / filterBetween the headers do',
    ),
  toolbar: z
    .array(toolbarItemSchema)
    .superRefine(paramsChecked({ button: toolbarButtonSchema }))
    .default([])
    .describe(
      `Tools above the table, in order: [{ "name": "reset-filters" }, { "name": "refresh" }, { "name": "button", "params": { "id": "archive", "label": "Archive", "icon": "delete", "needsSelection": true, "confirm": "Archive the rows selected ({count})?" } }] — the standard three — or names the host registered. A button emits toolbar-action with detail { id } and the rows selected; with needsSelection: true it is a bulk action, not to be pressed while no row is selected. Its icon is one of ${ACTION_ICONS.join(", ")}`,
    ),
  loadingIndicator: z
    .enum(["always", "first"])
    .default("always")
    .describe(
      "When the table shows that it is loading: always — on every fetch, over the rows —, or first — only until the first answer, never saying it is empty meanwhile; later fetches then show nothing (needs the loading input bound)",
    ),
  toolbarAlign: z
    .enum(["left", "right"])
    .default("right")
    .describe(
      "Where the bar's filters and tools stand: right (the default) at the bar's right edge, left straight after the title",
    ),
  columnStateKey: z
    .string()
    .default("")
    .describe(
      "The local-storage key the column menu's state is kept under while the columnState port is unbound; empty = one made from the rows path",
    ),
  cellSelection: z
    .boolean()
    .default(true)
    .describe(
      'Select cells as in a spreadsheet — a click selects one, a drag or Shift+click a rectangle — and offer the right-click menu: Copy, Copy with headers, Export as CSV (a link cell with contextMenu: "browser" keeps the right click on its link for the browser\'s own menu)',
    ),
  cellSelectionKey: z
    .enum(CELL_SELECTION_KEYS)
    .default("none")
    .describe(
      "Which key a press needs to select cells: none (the default) — a plain click or drag selects —, or modifier — only with Command (macOS) or Ctrl / the Windows key held (Shift still reaches from the first cell selected); a press with the key is then the cells' alone and a plain click the row's alone. The right-click menu and Ctrl/Cmd+C are as ever. For a table whose rows are links (rowLink)",
    ),
  rowLink: z
    .string()
    .default("")
    .describe(
      'Make the whole ROW a link: the property of a column whose cell is { "kind": "link" } ("name"). A plain click anywhere on a row, or Enter on it, then emits row-selected and after it link-clicked with that column\'s address for the row — react to link-clicked with nav/follow, as for the link itself. Empty (the default) = a row click only selects. Set cellSelectionKey to "modifier" with it, so a plain click does not select a cell on the way',
    ),
  exportName: z
    .string()
    .default("")
    .describe("The name of the CSV file the menu's export saves, without .csv; empty = one made from the rows path"),
  rowActions: z
    .array(rowActionSchema)
    .superRefine(paramsChecked({ button: rowButtonSchema, menu: rowMenuSchema }))
    .default([])
    .describe(
      'Actions offered at the start of a row while the pointer is over it: [{ "name": "favorite" }] — the standard star, reading the row\'s "favorite" property (params.property for another) —, [{ "name": "button", "params": { "id": "approve", "label": "Approve", "icon": "check", "pinned": true } }] — an icon the page describes (one of the icons the toolbar setting lists; danger, confirm: a question first; pinned: in view on every row), emitting detail { id } —, [{ "name": "menu", "params": { "items": [{ "id": "archive", "label": "Archive" }, { "id": "delete", "label": "Delete", "icon": "delete", "danger": true, "confirm": "Delete this row?" }] } }] — three dots that open a menu of such actions on a press (their tip is params.label, "More actions" by default; pinned as a button\'s), each emitting detail { id } under name "menu" — or names the host registered. Each use emits row-action',
    ),
  moreActionsText: z
    .string()
    .min(1)
    .default(MORE_ACTIONS)
    .describe(
      "The tip of the three dots at the end of a line of the column menu, shown while the pointer is over them; a press opens that column's actions (Pin left, Pin right, Unpin)",
    ),
  rowSelection: z
    .enum(ROW_SELECTION_MODES)
    .default("none")
    .describe(
      "Select ROWS with checkboxes: none (the default), or multiple — a checkbox at the start of every row and one in the header for all the rows held; Shift+click selects a range. What is selected is the selectedKeys input (the rows' keys), every change emits row-selection-changed, and the bar says how many are selected, with Clear",
    ),
  wrapCells: z
    .boolean()
    .default(false)
    .describe(
      "Let a cell's text wrap onto more lines; off (the default), every cell is one line, cut with an ellipsis where it does not fit its column",
    ),
  oneLineHeaders: z
    .boolean()
    .default(false)
    .describe(
      "Keep every column header on one line: a title that does not fit its column is cut with an ellipsis, and the pointer over it shows it whole; off (the default), a long title wraps",
    ),
};

export const tableContract = defineContract({
  kind: "table",
  description:
    "Rows from the store in columns; emits the row a user clicks; filters and sorting in the headers on request",
  io: { inputs: { ...tablePorts, ...tableHeaderPorts, ...tableFilterPorts, ...tableColumnPorts } },
  events: {
    ...tableEvents,
    ...tableHeaderEvents,
    ...tableColumnEvents,
    ...tableToolbarEvents,
    ...tableCellEvents,
    ...tableRowActionEvents,
  },
  settings: z.object(tableSettings),
  preview: {
    seed: {
      preview: {
        rows: [
          { id: "1", name: "Nightly", status: "Success" },
          { id: "2", name: "Smoke", status: "Failed" },
        ],
      },
    },
    viewModel: {
      inputs: { rows: "preview.rows" },
      columns: [
        { title: "#", property: "id" },
        { title: "Name", property: "name" },
        { title: "Status", property: "status", cell: { kind: "tag", tones: { Success: "success", Failed: "danger" } } },
      ],
    },
  },
});
