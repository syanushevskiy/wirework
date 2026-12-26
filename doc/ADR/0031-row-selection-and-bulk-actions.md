# ADR-0031: Row selection and bulk actions — rows ticked with checkboxes, and buttons a page describes

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

Every table kind selects ROWS with checkboxes when the page says
`rowSelection: "multiple"`. What is selected is the rows' keys at a store
path the page binds (`selectedKeys`). A BULK action is a tool of the bar
that acts on the rows selected, and a row's own action is an icon in the
row: both have a standard `button` a page describes in JSON, so neither
needs code. A press is one event — `toolbar-action` or `row-action` — and
the page's reaction calls the action that does the work. Built, for the
antd table, the infinite table and the grid table.

## 2. Problem

**Goal.** A person ticks several rows of a table and does one thing to all
of them; or presses a small button in one row to do one thing to that
row. A page author — a person or an AI agent — adds either by editing the
page's JSON.

**Context.** A table could say which row was clicked, and a row could
carry a star. There was no way to choose several rows, and nothing in the
bar could act on a row at all: a tool could only reload the list or clear
its filters. A new action in a row needed a component written, registered
and named, which is too much for "add an Approve button", and out of
reach for somebody who only edits the page.

**Scope.**

- In: checkboxes on the rows and in the header; the selection as the
  page's own data; a button in the bar that acts on the rows selected; a
  button in a row; both described in the page's JSON; the application's own
  tools given the selection.
- Not in: selecting every row of a list the browser does not hold (the
  header's checkbox takes the rows held); choosing exactly one row with a
  radio button; an action deciding by itself what it may do — the server
  decides (ADR-0012, ADR-0019).

**Acceptance criteria.**

- A table told to select rows shows a checkbox on every row and one in
  its header: all, some or none of the rows it holds.
- Shift takes every row between two presses. Space presses a checkbox.
- The page can read what is selected anywhere, change it, and clear it.
- The bar says how many rows are selected, with a way to select none.
- A button in the bar that acts on the selection cannot be pressed while
  nothing is selected, and can ask a question first that says how many
  rows it is about.
- A button in a row acts on that row, and can ask first.
- A checkbox or a button never opens the row.
- Adding, removing or changing any of this is an edit of the page's JSON.
- All of it works the same on the three table kinds.

## 3. Details

### Rows selected with checkboxes

- **The setting.** `rowSelection`: `none` (the default) or `multiple`. It
  is every table kind's (`tableSettings`), so the antd table, the infinite
  table and the grid table have it.
- **Where the checkbox stands.** In the ROW ACTIONS' column (ADR-0020),
  before the actions, always in view. A table has one column of controls at
  the start of its rows, whatever is in it: with a checkbox and no action
  the column is there too. It is no data column — not in the column menu,
  the cell selection, Copy or the export — and it counts into the table's
  least width, 28 px like an action.
- **The header's checkbox** is for the rows the table HOLDS: ticked when
  all of them are selected, half when some are (`data-held` `all` / `some`
  / `none` on `table-select-all`). A press selects every row held, or —
  when they all are — lets those go. An infinite list holds what it has
  loaded, a windowed one its slice: never "every row on the server". A
  table that holds no row has none to select: the checkbox is disabled.
- **Shift.** A press with Shift gives every row from the last one pressed
  to this one the state the press gives this row (`toggledRange`). The
  row last pressed is forgotten when the selection is made anew — the
  header's checkbox, Clear — and not used while nothing is selected: the
  page may have cleared the selection after acting on it, and a range must
  never begin at a row that was just acted on.
- A press that changes nothing (Clear with nothing selected) emits nothing.
- **What is selected is the page's state.** The `selectedKeys` port is a
  store path holding the rows' keys in the order they were selected. Every
  change emits `row-selection-changed` with `{ keys, rows }` — all the keys,
  and the rows of them the table holds — and writes the keys back by
  default (`writesBack`). So another widget reads the selection, an action
  clears it, and writing the path ticks the boxes.
- **Unbound**, the table keeps the keys itself. The checkboxes work, the
  page still hears every change, and a bulk action still gets the keys in
  its event; only nothing outside the table can read or clear them — so
  after a bulk Delete the keys of the rows that are gone stay selected. A
  page that ACTS on the selection binds the port; unbound is for a table
  somebody is still wiring.
- **A key stays selected while its row is not held** — a windowed list
  that moved on, a filter, a row since deleted. The table never drops what
  the page did not: the page clears what it acted on.
- **What the bar says.** "N selected" and Clear, after the title
  (`table-selection` with `data-count`; `table-selection-clear`) — and,
  when the table holds no row for some of the keys, how many: "5 selected
  (3 not shown)", so the number is never a puzzle. The words are a
  `status` that is ALWAYS there, empty while nothing is selected: a screen
  reader hears the first row ticked, and a table that selects rows always
  has its bar, so the first tick moves nothing.
- **A selected row is tinted**, by CSS from what its checkbox's place says
  (`data-row-selected`); the grid's row is several elements, so every cell
  says it.
- A checkbox is a control inside a cell: it never emits `row-selected`,
  which is the row OPENED. A click a popup brings up from outside the row
  (a question's OK) is not the row's either (`clickedOn`).

### A bulk action is a tool of the bar

- **A toolbar item is handed more.** Beside `refresh` and `resetFilters`:
  `selection` (`{ keys, rows }`, both empty without one), `act(detail?)`
  and `clearSelection()`. `act` emits the table's new `toolbar-action`
  with `{ name, detail, keys, rows }` — the item's name, what it says of
  itself, and the selection. This is the `act` ADR-0029 asked a toolbar
  item to have.
- So a bulk action is not a new kind of thing: it is a tool that reads the
  selection. There is no second list of actions, no second registry and no
  second extension point.
- **The page decides what a press means.** `on: { "toolbar-action":
[{ "call": "<the page's action>" }] }`. Reactions have no conditions
  (ADR-0002), so every tool of the table reaches the same list and the
  action tells them apart by `payload.name` and `payload.detail`.
- An action is told KEYS. It tells its server the keys and loads the list
  again; it never trusts a row the browser holds.
- **A button protects nothing.** `toolbar` and `rowActions` are settings,
  and a person's own view may hold any setting (ADR-0019): somebody can
  give themselves a button with any `id`, and the page's reaction routes it
  to the page's action like any other. So a button left out for a role
  hides it and decides nothing: the action reads its payload as data — the
  demo's parse it with a schema and act only on what they know — and the
  server refuses what the session may not do (ADR-0012).

### The standard `button`

One action a page DESCRIBES, in two places.

| Where                              | `params`                                                         | Emits                                                                   |
| ---------------------------------- | ---------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `toolbar: [{ name: "button" }]`    | `id`, `label`, `icon?`, `danger?`, `confirm?`, `needsSelection?` | `toolbar-action` with `name: "button"`, `detail: { id }`, the selection |
| `rowActions: [{ name: "button" }]` | `id`, `label`, `icon?`, `danger?`, `confirm?`, `pinned?`         | `row-action` with `name: "button"`, `detail: { id }`, the row           |

- `id` is kebab-case: what the event says was pressed.
- `icon` is one of twelve names the contract lists (`ACTION_ICONS`: check,
  close, delete, edit, reload, download, send, play, stop, copy, eye,
  flag); each implementation draws them its own way, and a name it lacks
  is a compile error there.
- `confirm` is a question asked first (antd's Popconfirm); the event is
  emitted on OK. In the bar, `{count}` in it is how many rows are selected
  — a number alone, so the question is worded for any number ("Delete the
  selected invoices ({count})?").
- `needsSelection: true` makes a bar button a bulk action: disabled while no
  row is selected, and its tip then says "Select rows first".
- In a row the button is its icon alone — the label is its name and its
  tip; without an icon it has a standard one. It shows under the pointer
  like every row action, or always with `pinned: true` — and while its
  question is open, which the pointer leaves the row to answer.
- The params are the contract's schemas (`toolbarButtonSchema`,
  `rowButtonSchema`), and the two list settings hold every entry named
  `button` to them WHERE THE PAGE IS CHECKED — at boot, at Import, in a
  builder: a button described wrongly (no `id`, an icon nobody draws, a
  misspelt key) is the table's problem, said with its place
  (`toolbar.1.params.id`), never a button silently missing. An author — a
  person or an AI agent — learns it before the page is used. The button
  reads them once more where it renders — that reading is what gives the
  defaults (`danger`, `pinned`, `needsSelection`: the check validates and
  changes nothing), and what covers a table mounted outside any page
  check, where the console says why, once. A name of the host's own keeps
  its params to its component.
- A host registers its own item under `button` to replace it, as with any
  standard name — AND TAKES THE SAME PARAMS: `button`, and a row's `menu`
  below, are the standard names whose params the contract fixes, so a
  replacement draws the button its own way and cannot give it another
  shape. (A host that had a row action of its own called `menu` must
  rename it: the name is the standard one's now.)
- A person's own view that holds a button described wrongly shows that
  table as a problem for that person, as any other wrong setting in a view
  does (it was a missing button). The builder's form does not offer the
  two lists, so it arrives only by a view edited by hand or imported.
- The buttons' params are STORED-FORMAT surface now: an icon's name
  dropped or a param renamed later turns stored tables into problems, not
  missing buttons — such a change needs a migration step (ADR-0017).

### The standard `menu` — a row's three dots

A row has room for one or two icons. The rest of its actions go behind
THREE DOTS: `rowActions: [{ "name": "menu", "params": { "items": [{ "id",
"label", "icon?", "danger?", "confirm?" }], "label?", "pinned?" } }]`.

- The dots say what they are in a TIP while the pointer is over them:
  `label`, "More actions" unless the page says otherwise (`MORE_ACTIONS`).
  It is their name for a screen reader too.
- A PRESS opens the menu and a press closes it; so does a press anywhere
  outside it, a choice in it and Escape. The pointer resting on the dots
  opens nothing.
- An item is described as a row's button is, without `pinned` — the dots
  are what is pinned. Two items of one menu may not share an `id`.
- An item chosen emits `row-action` with `name: "menu"`, `detail: { id }`
  and the row — after its question when it has one (`confirm`), asked where
  the dots are; Cancel, or a press elsewhere, acts on nothing.
- The dots show under the pointer like every row action, always with
  `pinned: true`, and while their menu or their question is open — the
  pointer has left the row for it.
- The params are the contract's (`rowMenuSchema`) and are held to it where
  the page is checked, as a button's are (`paramsChecked` holds every
  standard name that takes params): `rowActions.0.params.items` is the
  table's problem, never dots silently missing.
- One entry takes 28 pixels of the actions' column, however many items it
  holds.
- The same component draws the three dots at the end of a line of the
  column menu (ADR-0007): `MoreMenu`, with `useMoreMenu`; a row's menu
  adds `useRowMenu` (the params read, the question asked). The package
  exports `MoreMenu` and `MenuAction`.

### The page that shows it

`/demo/selection`, "Row selection" in the menu: twelve invoices in an antd
table, their list in the page's own store (no server).

- The bar: "Mark as paid" and "Delete" (bulk; Delete asks "Delete the
  selected invoices ({count})?"), "Start over" (needs no selection), and
  the page's own tool
  `selection-remind` — a menu, "By email" / "By SMS" — which shows what a
  host's item does with `selection` and `act`.
- A row: "Mark as paid" (pinned), "Delete" (asks first), and three dots —
  "Mark as sent" and "Delete…" (asks first).
- Two actions, `selection/act-on-selected` and `selection/act-on-row`,
  change the list in the store, say what was done at `selection.last`, and
  take what they acted on out of the selection.
- Three echoes show the keys selected, the row last opened and the last
  action.

### Packages

- `@wirework/widget-contracts` (`table.ts`): the setting, the
  `selectedKeys` port, `row-selection-changed`, `toolbar-action`, the two
  button schemas, `rowMenuSchema`, `ACTION_ICONS`; `button` in
  `TOOLBAR_ITEMS` and `ROW_ACTIONS`, `menu` in `ROW_ACTIONS`. The infinite
  table and the grid table take them by composition.
- `@wirework/antd-widgets`: `row-selection.ts` (the arithmetic, pure),
  `hooks/use-row-selection.ts`, `hooks/use-action-button.ts`,
  `hooks/use-more-menu.ts`, `widgets/action-button.tsx`,
  `widgets/more-menu.tsx`; the checkbox in `RowActionsCell` and
  `RowActionsTitle`, the count in `TableToolbar`. The table kit exports
  `useRowSelection` and `RowSelectionView`.
- `@wirework/ag-grid`: the same hook and the same cell; the header reads
  the selection from the body's context.

Tested by `e2e/features/row-selection.feature` (forty-one scenarios),
`row-selection.test.ts` (the arithmetic; and, in the grid's package, the
hook and `clickedOn` in jsdom), `table-buttons.test.ts` (the params held
where the page is checked), and the stories `RowSelection`,
`RowSelectionUnbound`, `ActionButtons`, `RowMenu`, `RowMenuNamed`,
`CustomBulkAction` (antd table),
`RowSelection` (infinite table, grid table).

### Not built

- "Select all N rows on the server": the header's checkbox takes the rows
  held. A page that needs it adds a bar button and an action of its own.
- A single-row selection (radio buttons).
- The NAMES in the two lists checked when the application boots: a name
  nobody registered is found when the table renders (ADR-0029, "table
  extras checked at boot"). The standard button's params are checked.
- A tool that shows only while rows are selected: a bulk action is always
  in the bar, disabled.

## 4. Options weighed

| Question                             | Options                                                                                    | Chosen, and why                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Where the selection lives            | Inside the table; a store path; either                                                     | A store path, the table's own state only when unbound: the page must read and clear it, and a table that works unwired is still worth having in the builder. |
| What a bulk action is                | A new `selectionActions` list with its own registry and extension point; or a toolbar item | A toolbar item given the selection and `act`: one list, one registry, and the `act` ADR-0029 already asked for.                                              |
| How an action is added without code  | Only registered components; a declarative `button`; reactions with conditions              | The `button`: an author's most common request becomes JSON. Conditions on reactions would change the engine for every widget.                                |
| What a button's event is called      | The button's own id as the event's `name`; or `name: "button"` with `detail: { id }`       | `detail.id`: `name` stays the name a thing is registered under, as for every other item.                                                                     |
| Where the checkbox stands            | A column of its own; antd's `rowSelection`; the row actions' column                        | The row actions' column: one cell the three table kinds already share, so the checkbox is one component and no library's own selection is used.              |
| What the header's checkbox selects   | Every row on the server; the rows rendered; the rows held                                  | The rows held: the only set the table knows the keys of.                                                                                                     |
| A selected key whose row is not held | Dropped; kept                                                                              | Kept: a windowed list drops rows all the time, and what is selected is the page's to clear.                                                                  |
| A bulk action with nothing selected  | Hidden; disabled                                                                           | Disabled: the bar does not move when a row is ticked, and the action is discoverable.                                                                        |
| More actions than a row has room for | A wider column; buttons that fold into dots by width; a `menu` entry the page lists        | The `menu`: the page says which actions are worth an icon, and the column's width stays a sum the table knows before it renders.                             |
| How a row's three dots open          | Under the pointer; at a press                                                              | At a press, with a tip under the pointer: a menu must not open under a pointer that only passes over a row.                                                  |
