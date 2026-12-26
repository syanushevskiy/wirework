/**
 * The RECIPES of the standard kinds (doc/ADR/0032-ai-instructions.md): how
 * the changes a page author asks for most are made in a page's JSON — a
 * button in every row, rows selected with checkboxes, a bulk action, a
 * column, the standard tools. Written here, beside the contracts they are
 * about; `recipes.test.ts` holds every example against its contract, so a
 * recipe cannot name a setting, a port or an event the kind does not have.
 *
 * In an example, a name in a store path or an action (`invoices.…`,
 * `invoices/…`) stands for the page's own: the catalog says which exist.
 */
import { defineRecipe, type Recipe } from "@wirework/schema";
import { ACTION_ICONS } from "./table";

/** Every table kind takes these: the antd table, the infinite list, the grid table. */
const TABLES = ["table", "infinite-table", "grid-table"] as const;

/** The icons a standard button may name, as a sentence lists them — the contract's own list, never a copy. */
const ICONS = ACTION_ICONS.map((icon) => `"${icon}"`).join(", ");

export const tableRecipes: readonly Recipe[] = [
  defineRecipe({
    id: "table-row-selection",
    title: "Let rows be selected with checkboxes",
    kinds: TABLES,
    steps: [
      'Set "rowSelection" to "multiple": every row gets a checkbox, the header one for all the rows the table holds.',
      'Bind the input "selectedKeys" to a store path of the page (for example "<page>.selected"). It holds the KEYS of the rows selected — the value of each row\'s "rowKey" property — in the order they were selected.',
      'Nothing more is needed: the event "row-selection-changed" writes that path by itself. Any other widget may read the path, and a reaction { "set": "<that path>", "value": [] } selects no row.',
    ],
    example: {
      inputs: { rows: "invoices.rows", selectedKeys: "invoices.selected" },
      rowSelection: "multiple",
    },
  }),
  defineRecipe({
    id: "table-bulk-action",
    title: "Add a bulk action — a button above the table that acts on the rows selected",
    kinds: TABLES,
    steps: [
      "The rows must be selectable first: see the recipe for checkboxes.",
      `Add to "toolbar" an entry { "name": "button", "params": { "id", "label", "needsSelection": true } }. "id" is kebab-case and says what the button does; "icon" is optional, one of ${ICONS}; "danger": true marks a dangerous action and "confirm" asks a question first — "{count}" in it is how many rows are selected, so word it for any number.`,
      'React to "toolbar-action" with one "call". The action is given { name: "button", detail: { id }, keys, rows }: "keys" are the keys of the rows selected.',
      'Every tool of the table reaches that one list of reactions, so the action must know this button\'s id. Use an action of the catalog whose description says it does; if none does, say that a developer must add one, which id it handles and what it must do with "keys".',
      'When the action does not clear the selection itself, add { "set": "<the selectedKeys path>", "value": [] } after the call.',
    ],
    example: {
      toolbar: [
        {
          name: "button",
          params: {
            id: "archive",
            label: "Archive",
            icon: "delete",
            danger: true,
            needsSelection: true,
            confirm: "Archive the selected invoices ({count})?",
          },
        },
      ],
      on: { "toolbar-action": [{ call: "invoices/act-on-selected" }, { set: "invoices.selected", value: [] }] },
    },
  }),
  defineRecipe({
    id: "table-row-button",
    title: "Add a button to every row — an actions column",
    kinds: TABLES,
    steps: [
      `Add to "rowActions" an entry { "name": "button", "params": { "id", "label", "icon" } }. "id" is kebab-case and says what the button does; "icon" is one of ${ICONS}. The buttons stand in one column at the start of every row, in the order listed; the label is the icon's name and its tip.`,
      'A button shows while the pointer is over its row; "pinned": true keeps it in view on every row. "danger": true and "confirm": "<a question>" are for an action that cannot be undone.',
      'React to "row-action" with one "call". The action is given { name: "button", key, row, detail: { id } }: "key" is the row\'s key.',
      "Every row action of the table reaches that one list of reactions, so the action must know this button's id. Use an action of the catalog whose description says it does; if none does, say that a developer must add one, which id it handles and what it must do with the row's key.",
    ],
    example: {
      rowActions: [
        { name: "button", params: { id: "approve", label: "Approve", icon: "check", pinned: true } },
        {
          name: "button",
          params: { id: "remove", label: "Delete", icon: "delete", danger: true, confirm: "Delete this invoice?" },
        },
      ],
      on: { "row-action": [{ call: "invoices/act-on-row" }] },
    },
  }),
  defineRecipe({
    id: "table-row-menu",
    title: "Put a row's less used actions behind three dots — a More actions menu",
    kinds: TABLES,
    steps: [
      'Add to "rowActions" ONE entry { "name": "menu", "params": { "items": [{ "id", "label", "icon"? }, …] } }: three dots in the actions column that open a menu of those items at a press. An item is described as a row button is ("danger", "confirm"), without "pinned".',
      'The dots say "More actions" under the pointer; "label" in the params gives other words. "pinned": true keeps the dots in view on every row.',
      'React to "row-action" with one "call", as for a row\'s buttons. The action is given { name: "menu", key, row, detail: { id } }: "id" is the item chosen.',
      "Keep as buttons the one or two actions used all the time, and put the rest in the menu: the actions column takes 28 pixels for every entry.",
    ],
    example: {
      rowActions: [
        { name: "button", params: { id: "approve", label: "Approve", icon: "check", pinned: true } },
        {
          name: "menu",
          params: {
            items: [
              { id: "duplicate", label: "Duplicate", icon: "copy" },
              { id: "remove", label: "Delete", icon: "delete", danger: true, confirm: "Delete this invoice?" },
            ],
          },
        },
      ],
      on: { "row-action": [{ call: "invoices/act-on-row" }] },
    },
  }),
  defineRecipe({
    id: "table-toolbar-button",
    title: "Add a button above the table that needs no selection",
    kinds: TABLES,
    steps: [
      'Add to "toolbar" an entry { "name": "button", "params": { "id", "label" } } — without "needsSelection" it can always be pressed.',
      'React to "toolbar-action" as a bulk action does; "keys" is then whatever happens to be selected, or empty.',
      'The standard tools are entries too: { "name": "refresh" } (react to the event "refresh" by calling what loads the rows) and { "name": "reset-filters" }.',
    ],
    example: {
      toolbar: [{ name: "refresh" }, { name: "button", params: { id: "export", label: "Export", icon: "download" } }],
      on: { "toolbar-action": [{ call: "invoices/act-on-selected" }] },
    },
  }),
  defineRecipe({
    id: "table-columns",
    title: "Add, remove, reorder or restyle a column",
    kinds: TABLES,
    steps: [
      'The "columns" setting is the list of columns in order: { "title", "property" } — "property" is a dot path into a row. Optional: "width" in pixels, "required": true (the user cannot hide it), "sortable": true, "filter", "cell".',
      '"cell" says how the value is shown: { "kind": "tag", "tones": { "<value>": "success" | "info" | "warning" | "danger" | "default" } } for a coloured tag, { "kind": "link", "to": "/path/{id}" } for a link whose {slots} are row properties, { "kind": "custom", "name": "<a registered cell>" } for one of the cells the catalog lists.',
      "When the table's input \"columns\" is bound, a loader writes the columns and this setting is only what shows before it answers: change the columns where the reaction that loads the table says (its action's entry in the catalog).",
    ],
    example: {
      columns: [
        { title: "#", property: "id", width: 110, required: true },
        { title: "Customer", property: "customer" },
        { title: "Status", property: "status", cell: { kind: "tag", tones: { Paid: "success", Sent: "info" } } },
        { title: "Open", property: "id", cell: { kind: "link", to: "/invoices/{id}" } },
      ],
    },
  }),
  defineRecipe({
    id: "table-row-link",
    title: "Open a page by a click anywhere on a row — the row as a link",
    kinds: TABLES,
    steps: [
      'One column must be a link: "cell": { "kind": "link", "to": "/path/{id}" }. Set "rowLink" to that column\'s "property": a plain click anywhere on a row, or Enter on it, then emits "row-selected" and after it "link-clicked" with the row\'s address.',
      'React to "link-clicked" with the navigation action the catalog lists (nav/follow) — the same reaction the link itself needs; nothing more is needed for the row.',
      'Set "cellSelectionKey" to "modifier" with it: cells are then selected only with Command (macOS) or Ctrl / the Windows key held, so a plain click opens the row and selects no cell on the way. Shift+click still reaches further; the right-click menu and Ctrl/Cmd+C copy as before.',
      'When the table\'s input "columns" is bound, the link cell is declared where the reaction that loads the table says; "rowLink" is still a setting of the table and names the column\'s id.',
    ],
    example: {
      columns: [
        { title: "#", property: "id", width: 110 },
        { title: "Customer", property: "customer", cell: { kind: "link", to: "/invoices/{id}" } },
      ],
      rowLink: "customer",
      cellSelectionKey: "modifier",
      on: { "link-clicked": [{ call: "nav/follow" }] },
    },
  }),
];
