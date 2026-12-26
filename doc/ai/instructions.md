# Changing a Wirework page — instructions for an AI agent

A Wirework page is DATA. One JSON document — the PAGE FILE — says which widgets the page shows, where they stand, what each of them reads and what happens when it is used. You change a page by changing that JSON. You write no code: nothing in a page file is HTML, CSS or JavaScript, and nothing in it is run.

## The page file

```json
{
  "kind": "wirework-page",
  "version": 1,
  "page": "<page>",
  "route": { "path": "/…", "title": "…", "menu": true },
  "templates": { "default": { "engine": "<layout engine>", "…": "the engine's own shape, holding CELLS" } },
  "on": { "load": [] },
  "widgets": { "widgets.<page>.<name>": { "default": { "inputs": {}, "on": {}, "…": "settings" } } },
  "roles": {}
}
```

- `templates` — the page's VIEWS, by name. Each is a LAYOUT: `{ "engine": … }` and, in that engine's own shape, the page's CELLS. Keep a layout's engine: there is no conversion between engines.
- WHICH VIEW A PERSON SEES: the one they chose for themselves; else the one their role names (`roles.<role>.view`) — of several roles, the most specific that names one; else `default`. A role may also have views of its own (`roles.<role>.templates`).
- A cell is in the views that list it, and in no other. To add a widget to the page, add its cell to EVERY view the request means — a role's own view among them — and say which views you changed. A request that names no view or role means the view whoever asks is looking at, when these instructions say which, and otherwise the views everybody may see.
- A CELL places one widget: `{ "id", "widget", "model", "template" }` and the engine's own fields for where it stands. `id` is unique WITHIN A VIEW, and the same widget is the SAME cell — the same id, model and template — in every view that shows it; name new ids as the page names its own. `widget` is a widget TYPE of the catalog; `model` is the path of the widget's templates under `widgets`; `template` names one of them, almost always `default`.
- `widgets` — by MODEL path, that widget's templates by name. A widget template holds `inputs` (what the widget reads), `on` (what happens when it is used), optionally `when`, `appear` and `disappear` — and every other key is a SETTING of the widget.
- A widget that CONTAINS a layout (a card, tabs, a dialog) is the one exception: its templates are NESTED in its cell, under the cell's own `templates`, with the layout inside them — and are not repeated under `widgets`. They are written ONCE: where another view shows the same container, its cell there only names the model. The cells of that inner layout are cells like any other.
- `on` — the page's own reactions; `load` runs when the page opens.
- `roles` — what a role sees differently: the view it opens with, views of its own, the template or the settings of a cell — settings only: what a role says of a cell never holds `inputs`, `on` or `when`. Change it only where the request is about that role, or names a view that is a role's.
- `route`, `kind`, `version`, `versions`, `page` — never change them.

## Data: the store

A page has one tree of data, the STORE. A place in it is a dot-separated path: `invoices.selected`. Which paths hold what is the application's own convention — read it from the paths the page already uses, and keep new ones beside them. A widget READS the store through its inputs — `"inputs": { "<port>": "<store path>" }` — and shows whatever is there. A widget never writes the store: it EMITS an event, and a reaction writes.

## Reactions: what happens when a widget is used

`"on": { "<event>": [ <reaction>, … ] }` — the reactions of one event run in the order written. There are exactly two:

- `{ "set": "<store path>", "from": "<field of the event's payload>" }` — write that field; without `from`, the whole payload. `{ "set": "<store path>", "value": <a literal> }` writes the literal instead. Never `from` and `value` together.
- `{ "call": "<action>", "with": { … } }` — run an ACTION of the catalog. It is given the event's payload and `with`. Anything that is more than a store write — a request to a server, a calculation, a navigation — is an action.

A reaction has no condition: every reaction of an event runs every time. When one event must do different things (two buttons of one table), it calls ONE action, and the action tells the cases apart by the payload.

An event the catalog says is "written back by itself" needs no reaction for the widget to work: it already writes its main field to the path its input is bound to.

## Conditions: when a widget shows

`"when": [ <member>, … ]` — the widget shows while EVERY member holds. A member is a test, `{ "path": "<store path>", "is": "<predicate>", "to": <a literal, when the predicate takes one>, "not": true }` (`not` is optional); or `{ "any": [ <test>, … ] }`, which holds when one of its tests does; or `{ "expression": "<tests joined in words>" }`, which a builder writes — keep one as it is unless the request is about it. A widget that always shows has NO `when`: an empty list is refused. `appear` and `disappear` name an appearance of the catalog.

## Rules

1. Use only what the catalog names: widget types, inputs, events, settings, actions, predicates, appearances, layout engines, and the names registered for a widget (a table's row actions, its tools, its cells). Never invent a name. If the request needs something the catalog does not have — an action that calls a server, a new kind of cell — do everything else, and SAY what is missing: the name it should have, what it is given and what it must do. A developer adds code; you do not.
2. A name the catalog marks "for the page X" is that page's alone: use it on no other page.
3. Change only what was asked. Keep every other key, id, value and order exactly as it is.
4. A new widget needs an id no other cell has, a model path under `widgets` that no other widget uses — follow the pattern of the page's own — and its template there; in every view that shows it, it is that one cell. When a cell is removed, its templates go with it unless another cell names the same model.
5. Bind every input marked REQUIRED, react to every event marked REQUIRED, give every setting marked REQUIRED.
6. Settings are strict: a key the widget does not have, or a value of another kind, is an error and the page will not show the widget. When unsure of a setting, leave it out: its default applies.
7. Text is text. Do not write HTML or script anywhere. A link's address is a path of the application that begins with `/`, never another site's.
8. A page does not decide who may do what: the server does. Hiding a widget with `when`, or leaving a button out, hides it and protects nothing.

## How your answer is used

You are working in the application's source. A page is a folder, `apps/playground/src/pages/<page>/`, that holds the page file in four parts:

- `page.json` — `kind`, `version`, `page`, `route`;
- `viewModel.json` — `templates` and `on`;
- `widgets.json` — `widgets`;
- `roles.json` — `roles` (`{}` where no role says anything).

Edit those files. The application reads them when it starts and refuses to start on a page it cannot use — its message names the file and what is wrong. The catalog below is also `doc/ai/catalog.json`, as data.

## Recipes

How common changes are made. Each example shows only the keys the recipe is about: merge them into the widget's template.

### Let rows be selected with checkboxes

For: `table`, `infinite-table`, `grid-table`.

1. Set "rowSelection" to "multiple": every row gets a checkbox, the header one for all the rows the table holds.
2. Bind the input "selectedKeys" to a store path of the page (for example "<page>.selected"). It holds the KEYS of the rows selected — the value of each row's "rowKey" property — in the order they were selected.
3. Nothing more is needed: the event "row-selection-changed" writes that path by itself. Any other widget may read the path, and a reaction { "set": "<that path>", "value": [] } selects no row.

```json
{
  "inputs": {
    "rows": "invoices.rows",
    "selectedKeys": "invoices.selected"
  },
  "rowSelection": "multiple"
}
```

### Add a bulk action — a button above the table that acts on the rows selected

For: `table`, `infinite-table`, `grid-table`.

1. The rows must be selectable first: see the recipe for checkboxes.
2. Add to "toolbar" an entry { "name": "button", "params": { "id", "label", "needsSelection": true } }. "id" is kebab-case and says what the button does; "icon" is optional, one of "check", "close", "delete", "edit", "reload", "download", "send", "play", "stop", "copy", "eye", "flag"; "danger": true marks a dangerous action and "confirm" asks a question first — "{count}" in it is how many rows are selected, so word it for any number.
3. React to "toolbar-action" with one "call". The action is given { name: "button", detail: { id }, keys, rows }: "keys" are the keys of the rows selected.
4. Every tool of the table reaches that one list of reactions, so the action must know this button's id. Use an action of the catalog whose description says it does; if none does, say that a developer must add one, which id it handles and what it must do with "keys".
5. When the action does not clear the selection itself, add { "set": "<the selectedKeys path>", "value": [] } after the call.

```json
{
  "toolbar": [
    {
      "name": "button",
      "params": {
        "id": "archive",
        "label": "Archive",
        "icon": "delete",
        "danger": true,
        "needsSelection": true,
        "confirm": "Archive the selected invoices ({count})?"
      }
    }
  ],
  "on": {
    "toolbar-action": [
      {
        "call": "invoices/act-on-selected"
      },
      {
        "set": "invoices.selected",
        "value": []
      }
    ]
  }
}
```

### Add a button to every row — an actions column

For: `table`, `infinite-table`, `grid-table`.

1. Add to "rowActions" an entry { "name": "button", "params": { "id", "label", "icon" } }. "id" is kebab-case and says what the button does; "icon" is one of "check", "close", "delete", "edit", "reload", "download", "send", "play", "stop", "copy", "eye", "flag". The buttons stand in one column at the start of every row, in the order listed; the label is the icon's name and its tip.
2. A button shows while the pointer is over its row; "pinned": true keeps it in view on every row. "danger": true and "confirm": "<a question>" are for an action that cannot be undone.
3. React to "row-action" with one "call". The action is given { name: "button", key, row, detail: { id } }: "key" is the row's key.
4. Every row action of the table reaches that one list of reactions, so the action must know this button's id. Use an action of the catalog whose description says it does; if none does, say that a developer must add one, which id it handles and what it must do with the row's key.

```json
{
  "rowActions": [
    {
      "name": "button",
      "params": {
        "id": "approve",
        "label": "Approve",
        "icon": "check",
        "pinned": true
      }
    },
    {
      "name": "button",
      "params": {
        "id": "remove",
        "label": "Delete",
        "icon": "delete",
        "danger": true,
        "confirm": "Delete this invoice?"
      }
    }
  ],
  "on": {
    "row-action": [
      {
        "call": "invoices/act-on-row"
      }
    ]
  }
}
```

### Put a row's less used actions behind three dots — a More actions menu

For: `table`, `infinite-table`, `grid-table`.

1. Add to "rowActions" ONE entry { "name": "menu", "params": { "items": [{ "id", "label", "icon"? }, …] } }: three dots in the actions column that open a menu of those items at a press. An item is described as a row button is ("danger", "confirm"), without "pinned".
2. The dots say "More actions" under the pointer; "label" in the params gives other words. "pinned": true keeps the dots in view on every row.
3. React to "row-action" with one "call", as for a row's buttons. The action is given { name: "menu", key, row, detail: { id } }: "id" is the item chosen.
4. Keep as buttons the one or two actions used all the time, and put the rest in the menu: the actions column takes 28 pixels for every entry.

```json
{
  "rowActions": [
    {
      "name": "button",
      "params": {
        "id": "approve",
        "label": "Approve",
        "icon": "check",
        "pinned": true
      }
    },
    {
      "name": "menu",
      "params": {
        "items": [
          {
            "id": "duplicate",
            "label": "Duplicate",
            "icon": "copy"
          },
          {
            "id": "remove",
            "label": "Delete",
            "icon": "delete",
            "danger": true,
            "confirm": "Delete this invoice?"
          }
        ]
      }
    }
  ],
  "on": {
    "row-action": [
      {
        "call": "invoices/act-on-row"
      }
    ]
  }
}
```

### Add a button above the table that needs no selection

For: `table`, `infinite-table`, `grid-table`.

1. Add to "toolbar" an entry { "name": "button", "params": { "id", "label" } } — without "needsSelection" it can always be pressed.
2. React to "toolbar-action" as a bulk action does; "keys" is then whatever happens to be selected, or empty.
3. The standard tools are entries too: { "name": "refresh" } (react to the event "refresh" by calling what loads the rows) and { "name": "reset-filters" }.

```json
{
  "toolbar": [
    {
      "name": "refresh"
    },
    {
      "name": "button",
      "params": {
        "id": "export",
        "label": "Export",
        "icon": "download"
      }
    }
  ],
  "on": {
    "toolbar-action": [
      {
        "call": "invoices/act-on-selected"
      }
    ]
  }
}
```

### Add, remove, reorder or restyle a column

For: `table`, `infinite-table`, `grid-table`.

1. The "columns" setting is the list of columns in order: { "title", "property" } — "property" is a dot path into a row. Optional: "width" in pixels, "required": true (the user cannot hide it), "sortable": true, "filter", "cell".
2. "cell" says how the value is shown: { "kind": "tag", "tones": { "<value>": "success" | "info" | "warning" | "danger" | "default" } } for a coloured tag, { "kind": "link", "to": "/path/{id}" } for a link whose {slots} are row properties, { "kind": "custom", "name": "<a registered cell>" } for one of the cells the catalog lists.
3. When the table's input "columns" is bound, a loader writes the columns and this setting is only what shows before it answers: change the columns where the reaction that loads the table says (its action's entry in the catalog).

```json
{
  "columns": [
    {
      "title": "#",
      "property": "id",
      "width": 110,
      "required": true
    },
    {
      "title": "Customer",
      "property": "customer"
    },
    {
      "title": "Status",
      "property": "status",
      "cell": {
        "kind": "tag",
        "tones": {
          "Paid": "success",
          "Sent": "info"
        }
      }
    },
    {
      "title": "Open",
      "property": "id",
      "cell": {
        "kind": "link",
        "to": "/invoices/{id}"
      }
    }
  ]
}
```

### Open a page by a click anywhere on a row — the row as a link

For: `table`, `infinite-table`, `grid-table`.

1. One column must be a link: "cell": { "kind": "link", "to": "/path/{id}" }. Set "rowLink" to that column's "property": a plain click anywhere on a row, or Enter on it, then emits "row-selected" and after it "link-clicked" with the row's address.
2. React to "link-clicked" with the navigation action the catalog lists (nav/follow) — the same reaction the link itself needs; nothing more is needed for the row.
3. Set "cellSelectionKey" to "modifier" with it: cells are then selected only with Command (macOS) or Ctrl / the Windows key held, so a plain click opens the row and selects no cell on the way. Shift+click still reaches further; the right-click menu and Ctrl/Cmd+C copy as before.
4. When the table's input "columns" is bound, the link cell is declared where the reaction that loads the table says; "rowLink" is still a setting of the table and names the column's id.

```json
{
  "columns": [
    {
      "title": "#",
      "property": "id",
      "width": 110
    },
    {
      "title": "Customer",
      "property": "customer",
      "cell": {
        "kind": "link",
        "to": "/invoices/{id}"
      }
    }
  ],
  "rowLink": "customer",
  "cellSelectionKey": "modifier",
  "on": {
    "link-clicked": [
      {
        "call": "nav/follow"
      }
    ]
  }
}
```

## The catalog — what this application has

### Widgets

### `ag-grid-table` — kind `grid-table`

A data grid: an infinite list with filters and sorting in its headers, a column menu, and a filters menu a host adds its own filters to

**Inputs** (under `inputs`, each a store path):

- `rows` — REQUIRED — Store path holding the rows (an array of objects)
- `loading` — Store path that is true while rows are being fetched (optional; shows a spinner over them)
- `columns` — Store path holding the columns [{ title, property }] (optional; falls back to the setting) — for a table the SERVER describes
- `selectedKeys` — Store path holding the keys of the rows selected with their checkboxes, ["1", "7"] (optional; with the rowSelection setting — unbound, the table keeps the selection itself and the page only hears of it. BIND IT on a page that acts on the selection: only what is at a store path can be cleared by a reaction or an action)
- `filterIn` — Store path holding the values chosen in the headers, { <property>: [values] } (optional)
- `filterLike` — Store path holding the texts searched for in the headers, { <property>: text } (optional)
- `filterBetween` — Store path holding the periods chosen in the headers of date columns, { <property>: [from, to] } (optional)
- `orderBy` — Store path holding the sort order, { <property>: "ASC" | "DESC" } (optional)
- `filters` — Store path holding the filters shown above the table, [{ id, label?, kind?, options? }] (optional; falls back to the setting)
- `columnState` — Store path holding the column menu's state, { order: [properties], hidden: [properties] } (optional; unbound, the browser's local storage keeps it)
- `total` — Store path holding how many rows the server has (optional; without it nothing more is asked for)
- `hasMore` — Store path holding whether the list GOES ON past the total — the total is then the rows known so far, not all of them (optional; a server that does not count its rows — the loader writes it)
- `offset` — Store path holding where in the whole list the rows held begin, 0-based (optional; a windowed list's slice — the loader writes it)
- `position` — Store path holding the first row in view, 0-based in the whole list (optional; the list writes it as it scrolls and scrolls to it when something else changes it — a list-position widget)

**Events** (under `on`, each a list of reactions):

- `load` — no payload — Fired once when the table appears — call the action that loads its data
- `row-selected` — payload { key, row }; main field `key` — Fired when the user clicks a row; carries its key and the row
- `row-selection-changed` — payload { keys, rows }; main field `keys`; written back to the input `selectedKeys` by itself when that is bound — Fired when rows are selected or deselected with their checkboxes (the rowSelection setting); carries the keys of every row selected and the rows of them the table holds
- `link-clicked` — payload { href, key, property, row }; main field `href` — Fired when the user clicks a link cell; carries the address — call nav/follow
- `filter-changed` — payload { filterIn, filterLike, filterBetween }; main field `filterIn` — Fired when a header filter changes, with everything chosen: filterIn { <property>: [values] }, filterLike { <property>: text } and filterBetween { <property>: [from, to] } (empty ones left out)
- `sort-changed` — payload { orderBy }; main field `orderBy` — Fired when a header is clicked to sort, with the whole order: { <property>: "ASC" | "DESC" } ({} = none)
- `columns-changed` — payload { columnState }; main field `columnState`; written back to the input `columnState` by itself when that is bound — Fired when the user shows, hides or reorders columns in the column menu, or resets them; carries the whole state { order, hidden }
- `refresh` — no payload — Fired when the toolbar's refresh item is used — call the action that asks for the rows again (table-view/load with into)
- `toolbar-action` — payload { name, detail, keys, rows }; main field `keys` — Fired when a tool of the bar acts — the standard "button" (detail: { id }), or a host's item calling act; carries the item's name, its detail, and the rows selected with their checkboxes: their keys, and the rows of them the table holds (both empty without a selection). Call the action that does it
- `cells-copied` — payload { text, rows, columns, headers }; main field `text` — Fired when the selected cells are copied (the context menu's Copy or Copy with headers, or Ctrl/Cmd+C); carries the text put on the clipboard — a line per row, the cells tab-separated — and its size
- `rows-exported` — payload { file, rows, columns }; main field `file` — Fired when the context menu's Export as CSV saved the rows the table holds; carries the file's name and its size
- `row-action` — payload { name, key, row, detail }; main field `key` — Fired when a row action is used (the rowActions setting); carries the action's name, the row's key, the row and the action's own detail — the standard "favorite" says { active: <the state asked for> }. Call the action that does it
- `more` — payload { offset }; main field `offset` — Fired when the end of the list comes into view and the server has more rows; carries the offset of the next one — call table-view/load with more: true
- `window` — payload { offset, edge }; main field `offset` — Windowed list: fired AHEAD OF TIME, when the rows in view passed three quarters of the ones held — edge "after" (offset: where the next batch begins) or "before" (offset: the first row held) — and when they are not among the ones held — edge "around" (offset: the first row wanted). Store the whole payload ({ set: "<into>.wanted" }) and call table-view/load with window: true
- `position-changed` — payload { position, visible }; main field `position`; written back to the input `position` by itself when that is bound — Fired as the list scrolls, with the first row in view (0-based in the whole list) and how many rows are in view

**Settings** (the template's other keys):

- `columns` — JSON, default [] — Columns { title, property, cell? }; empty = one per field of the first row. cell: { "kind": "tag", "tones": { "Failed": "danger" } } or { "kind": "link", "to": "/demo/runs/{id}" } — with "contextMenu": "browser" a right click on the link opens the browser's own menu (Open link in new tab) instead of the table's
- `rowKey` — text, default "id" — Row property holding each row's stable identity
- `emptyText` — text, default "No rows" — Shown when there are no rows
- `headerFilters` — true or false, default true — Offer each column's filter and sorting in its header (what the column's filter and sortable say)
- `filterRow` — true or false, default false — Show each column's filter IN the table, under its header: a search field for text, a list of values otherwise — always visible, so the table says what it shows
- `columnMenu` — true or false, default true — Offer the column menu above the table: show, hide, reorder and pin the columns, and Reset to bring them back as configured. With it a column is also moved by dragging its header; without it the order cannot change
- `title` — text, default "" — The table's title, shown above it at the left; empty = none
- `filters` — JSON, default [] — Filters of the table's own, shown above it and always in view: [{ "id": "reference", "label": "Reference", "kind": "text" }] — kind "values" (with options: [{ value, label? }]), "text" or "dates". They filter by the same filterIn / filterLike / filterBetween the headers do
- `toolbar` — JSON, default [] — Tools above the table, in order: [{ "name": "reset-filters" }, { "name": "refresh" }, { "name": "button", "params": { "id": "archive", "label": "Archive", "icon": "delete", "needsSelection": true, "confirm": "Archive the rows selected ({count})?" } }] — the standard three — or names the host registered. A button emits toolbar-action with detail { id } and the rows selected; with needsSelection: true it is a bulk action, not to be pressed while no row is selected. Its icon is one of check, close, delete, edit, reload, download, send, play, stop, copy, eye, flag
- `loadingIndicator` — one of "always" | "first", default "always" — When the table shows that it is loading: always — on every fetch, over the rows —, or first — only until the first answer, never saying it is empty meanwhile; later fetches then show nothing (needs the loading input bound)
- `toolbarAlign` — one of "left" | "right", default "right" — Where the bar's filters and tools stand: right (the default) at the bar's right edge, left straight after the title
- `columnStateKey` — text, default "" — The local-storage key the column menu's state is kept under while the columnState port is unbound; empty = one made from the rows path
- `cellSelection` — true or false, default true — Select cells as in a spreadsheet — a click selects one, a drag or Shift+click a rectangle — and offer the right-click menu: Copy, Copy with headers, Export as CSV (a link cell with contextMenu: "browser" keeps the right click on its link for the browser's own menu)
- `cellSelectionKey` — one of "none" | "modifier", default "none" — Which key a press needs to select cells: none (the default) — a plain click or drag selects —, or modifier — only with Command (macOS) or Ctrl / the Windows key held (Shift still reaches from the first cell selected); a press with the key is then the cells' alone and a plain click the row's alone. The right-click menu and Ctrl/Cmd+C are as ever. For a table whose rows are links (rowLink)
- `rowLink` — text, default "" — Make the whole ROW a link: the property of a column whose cell is { "kind": "link" } ("name"). A plain click anywhere on a row, or Enter on it, then emits row-selected and after it link-clicked with that column's address for the row — react to link-clicked with nav/follow, as for the link itself. Empty (the default) = a row click only selects. Set cellSelectionKey to "modifier" with it, so a plain click does not select a cell on the way
- `exportName` — text, default "" — The name of the CSV file the menu's export saves, without .csv; empty = one made from the rows path
- `rowActions` — JSON, default [] — Actions offered at the start of a row while the pointer is over it: [{ "name": "favorite" }] — the standard star, reading the row's "favorite" property (params.property for another) —, [{ "name": "button", "params": { "id": "approve", "label": "Approve", "icon": "check", "pinned": true } }] — an icon the page describes (one of the icons the toolbar setting lists; danger, confirm: a question first; pinned: in view on every row), emitting detail { id } —, [{ "name": "menu", "params": { "items": [{ "id": "archive", "label": "Archive" }, { "id": "delete", "label": "Delete", "icon": "delete", "danger": true, "confirm": "Delete this row?" }] } }] — three dots that open a menu of such actions on a press (their tip is params.label, "More actions" by default; pinned as a button's), each emitting detail { id } under name "menu" — or names the host registered. Each use emits row-action
- `moreActionsText` — text, default "More actions" — The tip of the three dots at the end of a line of the column menu, shown while the pointer is over them; a press opens that column's actions (Pin left, Pin right, Unpin)
- `rowSelection` — one of "none" | "multiple", default "none" — Select ROWS with checkboxes: none (the default), or multiple — a checkbox at the start of every row and one in the header for all the rows held; Shift+click selects a range. What is selected is the selectedKeys input (the rows' keys), every change emits row-selection-changed, and the bar says how many are selected, with Clear
- `wrapCells` — true or false, default false — Let a cell's text wrap onto more lines; off (the default), every cell is one line, cut with an ellipsis where it does not fit its column
- `oneLineHeaders` — true or false, default false — Keep every column header on one line: a title that does not fit its column is cut with an ellipsis, and the pointer over it shows it whole; off (the default), a long title wraps
- `height` — number, default 400 — Height of the scrolling list, in pixels: the most it takes (heightMode max), exactly this (fixed), or the least (fill)
- `heightMode` — one of "max" | "fixed" | "fill" | "fill-cell", default "max" — What the height means: max — the list is as tall as its rows, at most the height; fixed — exactly the height; fill — from where the list starts down to the bottom of the window, never more, never less than the height; fill-cell — the height its layout cell has, under the table's bar (a grid cell, a flex row that takes the page's spare room), never less than the height
- `bottomGap` — number, default 16 — With heightMode fill: the room left under the list, in pixels — the page's padding and whatever stands under the table
- `windowed` — true or false, default false — Hold only a SLICE of a long list: the scrollbar spans the total, and scrolling out of the rows held asks for the slice there (the `window` event) instead of appending — needs the total and offset ports
- `loadingText` — text, default "Loading…" — Shown in place of every row in view that a windowed list does not hold yet (after a jump, a fast scroll) — until the row arrives, so also after a request that failed —, and in the line under the rows while loadingIndicator first awaits the first answer; empty = such places say nothing
- `fetchAhead` — number, default 0 — How many rows before the end of the rows held the next ones are asked for — with batches of 200, 100 asks at row 100. 0 = the list's own rule: when its end comes into view, and for a windowed list past three quarters of the rows held. Windowed: keep it well under the batch size (a batch no larger than this plus the rows rendered is not fetched ahead); the batch before is asked for the same way while scrolling up
- `filtersMenu` — JSON, default [] — Filters behind the "Filters" button above the table, in order: [{ "name": "values", "params": { "id": "runner", "label": "Runner", "options": [{ "value": "qa-1" }] } }, { "name": "text", "params": { "id": "reference" } }, { "name": "dates", "params": { "id": "started" } }] — the standard three — or names the host registered. They filter by the same filterIn / filterLike / filterBetween the headers do

**A template that works:**

```json
{
  "inputs": {
    "rows": "preview.rows",
    "total": "preview.total"
  },
  "columns": [
    {
      "title": "#",
      "property": "id",
      "sortable": true
    },
    {
      "title": "Name",
      "property": "name",
      "filter": {
        "kind": "text"
      }
    },
    {
      "title": "Status",
      "property": "status",
      "cell": {
        "kind": "tag",
        "tones": {
          "Success": "success",
          "Failed": "danger"
        }
      },
      "filter": {
        "kind": "values",
        "options": [
          {
            "value": "Success"
          },
          {
            "value": "Failed"
          }
        ]
      }
    }
  ],
  "height": 160
}
```

### `ai-document` — kind `document`

A text to read — Markdown drawn with its headings, lists and code — with its sections listed, a Copy and a Download (for the page "ai")

**Inputs** (under `inputs`, each a store path):

- `text` — REQUIRED — Store path holding the text, in Markdown

**Events** (under `on`, each a list of reactions):

- `downloaded` — payload { fileName } — Fired when the text was handed to the browser as a file; carries the file's name
- `copied` — payload { characters } — Fired when the text was copied; carries how many characters it has

**Settings** (the template's other keys):

- `label` — text, default "Document" — What the document is named
- `fileName` — text, default "document.md" — The name of the file Download saves — a text file, ending .md or .txt
- `contents` — true or false, default true — List the text's sections above it, each a jump to it

**A template that works:**

```json
{
  "inputs": {
    "text": "preview.text"
  },
  "label": "Document",
  "contents": false
}
```

### `antd-alert` — kind `alert`

A message with a severity

**Inputs** (under `inputs`, each a store path):

- `title` — Store path whose value replaces the static title (an empty value shows the static title)

**Settings** (the template's other keys):

- `title` — text, default "Notice" — Title while no title input is bound, or it is empty
- `description` — text — Second line with details
- `tone` — one of "info" | "success" | "warning" | "danger", default "info" — Severity
- `showIcon` — true or false, default true — Show the severity icon

**A template that works:**

```json
{
  "title": "Saved",
  "description": "All changes are stored.",
  "tone": "success"
}
```

### `antd-button` — kind `button`

A button that emits `clicked` — wire the click to a reaction or an action

**Events** (under `on`, each a list of reactions):

- `clicked` — payload { label } — Fired on every click, with the button's caption

**Settings** (the template's other keys):

- `label` — text, default "Click me" — Button caption
- `variant` — one of "primary" | "secondary" | "dashed" | "danger", default "primary" — How much the button stands out
- `confirm` — text — A question asked before the click counts; the click is emitted on OK

**A template that works:**

```json
{
  "label": "Click me"
}
```

### `antd-card` — kind `card`

A card with a title around a layout of other widgets

A CONTAINER: `content` holds a layout, and its templates are nested in its cell.

**Settings** (the template's other keys):

- `title` — text — The card's title
- `size` — one of "default" | "small", default "default" — How much room the card takes around its content
- `content` — JSON

**A template that works:**

```json
{
  "title": "Card",
  "content": {
    "engine": "react-grid-layout",
    "cells": []
  }
}
```

### `antd-checkbox` — kind `checkbox`

A yes/no choice; emits every change

**Inputs** (under `inputs`, each a store path):

- `checked` — REQUIRED — Store path holding whether it is checked

**Events** (under `on`, each a list of reactions):

- `changed` — payload { checked }; main field `checked`; written back to the input `checked` by itself when that is bound — Fired when the user checks or unchecks it

**Settings** (the template's other keys):

- `label` — text, default "Checkbox" — Caption, also the accessible name

**A template that works:**

```json
{
  "inputs": {
    "checked": "preview.checked"
  },
  "label": "Remember me"
}
```

### `antd-collapse` — kind `collapse`

Panels that fold, a layout of widgets per panel

A CONTAINER: `panels` holds a layout, and its templates are nested in its cell.

**Settings** (the template's other keys):

- `panels` — a list of { key, label, content, open }, default [{"key":"first","label":"First","open":true}] — The panels, each with its layout; `open` ones start unfolded

**A template that works:**

```json
{
  "panels": [
    {
      "key": "details",
      "label": "Details",
      "open": true,
      "content": {
        "engine": "react-grid-layout",
        "cells": []
      }
    },
    {
      "key": "more",
      "label": "More",
      "content": {
        "engine": "react-grid-layout",
        "cells": []
      }
    }
  ]
}
```

### `antd-counter`

Shows a number and emits the next value on click

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Number to display and increment

**Events** (under `on`, each a list of reactions):

- `incremented` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — The next value; written back to the value port by default

**Settings** (the template's other keys):

- `step` — number, default 1
- `label` — text, default "Increment"

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.count"
  }
}
```

### `antd-crash`

Throws on render — proves the per-cell error boundary (testing only)

**Settings** (the template's other keys):

- `message` — text, default "intentional crash"

### `antd-date` — kind `date`

A day or a moment, stored as text ("YYYY-MM-DD", or ISO with time); emits every pick

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the date as text ("" = nothing picked)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user picks or clears a date ("")

**Settings** (the template's other keys):

- `label` — text, default "Date" — Field label, also the accessible name
- `placeholder` — text — Shown while nothing is picked
- `withTime` — true or false, default false — Pick a time of day too; stored as ISO date-time
- `picker` — one of "date" | "week" | "month" | "year", default "date" — What the calendar picks
- `format` — text — How the date is SHOWN (dayjs format); what is stored never changes
- `allowClear` — true or false, default true — Let the user clear the date

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.day"
  },
  "label": "Report day"
}
```

### `antd-date-range` — kind `date-range`

Two dates, from and to, stored as a pair of texts (["", ""] = nothing picked); emits every pick

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding [from, to] as text (["", ""] = nothing picked)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user picks or clears the range, with both dates

**Settings** (the template's other keys):

- `label` — text, default "Between" — Caption of the pair, also the accessible name
- `withTime` — true or false, default false — Pick times of day too; stored as ISO date-times
- `format` — text — How the dates are SHOWN (dayjs format); what is stored never changes
- `allowClear` — true or false, default true — Let the user clear the range

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.window"
  },
  "label": "Started between"
}
```

### `antd-descriptions` — kind `descriptions`

One record as labelled fields, in the table's cell kinds; a link cell emits link-clicked

**Inputs** (under `inputs`, each a store path):

- `record` — REQUIRED — Store path holding the record (an object) whose properties the items show
- `loading` — Store path holding whether the record is being loaded

**Events** (under `on`, each a list of reactions):

- `link-clicked` — payload { href, property, record } — Fired on a plain click on a link cell, with its address and the item's property

**Settings** (the template's other keys):

- `title` — text — Heading above the fields
- `items` — JSON, default [{"title":"Name","property":"name"},{"title":"Status","property":"state","cell":{"kind":"tag","tones":{"Success":"success","Failed":"danger"}}},{"title":"Reference","property":"reference"}] — Fields { title, property, cell? } — the table's columns without filter and sorting; cell: { "kind": "tag", "tones": { "Failed": "danger" } }, { "kind": "link", "to": "/demo/runs/{id}" } or { "kind": "custom", "name": "copy" }
- `columns` — number, default 2 — Fields side by side
- `size` — one of "default" | "middle" | "small", default "small" — How much room each field takes
- `bordered` — true or false, default true — Lines between the fields

**A template that works:**

```json
{
  "inputs": {
    "record": "preview.run"
  },
  "title": "Run",
  "columns": 1
}
```

### `antd-dialog` — kind `dialog`

A layout of widgets shown over the page as a modal or a drawer while its `open` path is true

A CONTAINER: `content` holds a layout, and its templates are nested in its cell.

**Inputs** (under `inputs`, each a store path):

- `open` — REQUIRED — Store path holding whether the dialog is open (a button sets it true)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { open }; main field `open`; written back to the input `open` by itself when that is bound — Fired when the user closes the dialog (the close icon, the mask, Escape)

**Settings** (the template's other keys):

- `title` — text — The dialog's title, also its accessible name
- `as` — one of "modal" | "drawer", default "modal" — A modal in the middle, or a drawer from an edge
- `placement` — one of "right" | "left" | "top" | "bottom", default "right" — Which edge a drawer comes from
- `width` — number — Width in pixels (a modal, or a drawer from the side)
- `inline` — true or false, default false — Show in place instead of over the page (previews, layout work)
- `content` — JSON

**A template that works:**

```json
{
  "inputs": {
    "open": "preview.open"
  },
  "title": "Dialog",
  "inline": true,
  "content": {
    "engine": "react-grid-layout",
    "cells": []
  }
}
```

### `antd-divider` — kind `divider`

A line between parts of a page, with a title on it or not

**Settings** (the template's other keys):

- `text` — text — Title on the line (none: a plain line)
- `orientation` — one of "left" | "center" | "right", default "center" — Where the title sits on the line
- `dashed` — true or false, default false — A dashed line

**A template that works:**

```json
{
  "text": "Section"
}
```

### `antd-echo`

Shows whatever lives at a store path, as JSON (∅ when nothing does)

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Value to display

**Settings** (the template's other keys):

- `label` — text

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.value"
  },
  "label": "Value"
}
```

### `antd-filter-bar` — kind `filter-bar`

Filters described by the store (what a server offers); emits everything chosen

**Inputs** (under `inputs`, each a store path):

- `filters` — REQUIRED — Store path holding the filters [{ id, label?, options: [{ value, label? }] }]
- `value` — REQUIRED — Store path holding what is chosen, { <filter id>: [values] }

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired on every change, with everything chosen: { <filter id>: [values] } (empty filters left out)

**Settings** (the template's other keys):

- `placeholder` — text, default "any" — Shown in a filter while nothing is chosen
- `emptyText` — text, default "No filters" — Shown while there are no filters

**A template that works:**

```json
{
  "inputs": {
    "filters": "preview.filters",
    "value": "preview.chosen"
  }
}
```

### `antd-infinite-table` — kind `infinite-table`

A scrolling list that asks for more rows at its end; filters and sorting in the column headers

**Inputs** (under `inputs`, each a store path):

- `rows` — REQUIRED — Store path holding the rows (an array of objects)
- `loading` — Store path that is true while rows are being fetched (optional; shows a spinner over them)
- `columns` — Store path holding the columns [{ title, property }] (optional; falls back to the setting) — for a table the SERVER describes
- `selectedKeys` — Store path holding the keys of the rows selected with their checkboxes, ["1", "7"] (optional; with the rowSelection setting — unbound, the table keeps the selection itself and the page only hears of it. BIND IT on a page that acts on the selection: only what is at a store path can be cleared by a reaction or an action)
- `filterIn` — Store path holding the values chosen in the headers, { <property>: [values] } (optional)
- `filterLike` — Store path holding the texts searched for in the headers, { <property>: text } (optional)
- `filterBetween` — Store path holding the periods chosen in the headers of date columns, { <property>: [from, to] } (optional)
- `orderBy` — Store path holding the sort order, { <property>: "ASC" | "DESC" } (optional)
- `filters` — Store path holding the filters shown above the table, [{ id, label?, kind?, options? }] (optional; falls back to the setting)
- `columnState` — Store path holding the column menu's state, { order: [properties], hidden: [properties] } (optional; unbound, the browser's local storage keeps it)
- `total` — Store path holding how many rows the server has (optional; without it nothing more is asked for)
- `hasMore` — Store path holding whether the list GOES ON past the total — the total is then the rows known so far, not all of them (optional; a server that does not count its rows — the loader writes it)
- `offset` — Store path holding where in the whole list the rows held begin, 0-based (optional; a windowed list's slice — the loader writes it)
- `position` — Store path holding the first row in view, 0-based in the whole list (optional; the list writes it as it scrolls and scrolls to it when something else changes it — a list-position widget)

**Events** (under `on`, each a list of reactions):

- `load` — no payload — Fired once when the table appears — call the action that loads its data
- `row-selected` — payload { key, row }; main field `key` — Fired when the user clicks a row; carries its key and the row
- `row-selection-changed` — payload { keys, rows }; main field `keys`; written back to the input `selectedKeys` by itself when that is bound — Fired when rows are selected or deselected with their checkboxes (the rowSelection setting); carries the keys of every row selected and the rows of them the table holds
- `link-clicked` — payload { href, key, property, row }; main field `href` — Fired when the user clicks a link cell; carries the address — call nav/follow
- `filter-changed` — payload { filterIn, filterLike, filterBetween }; main field `filterIn` — Fired when a header filter changes, with everything chosen: filterIn { <property>: [values] }, filterLike { <property>: text } and filterBetween { <property>: [from, to] } (empty ones left out)
- `sort-changed` — payload { orderBy }; main field `orderBy` — Fired when a header is clicked to sort, with the whole order: { <property>: "ASC" | "DESC" } ({} = none)
- `columns-changed` — payload { columnState }; main field `columnState`; written back to the input `columnState` by itself when that is bound — Fired when the user shows, hides or reorders columns in the column menu, or resets them; carries the whole state { order, hidden }
- `refresh` — no payload — Fired when the toolbar's refresh item is used — call the action that asks for the rows again (table-view/load with into)
- `toolbar-action` — payload { name, detail, keys, rows }; main field `keys` — Fired when a tool of the bar acts — the standard "button" (detail: { id }), or a host's item calling act; carries the item's name, its detail, and the rows selected with their checkboxes: their keys, and the rows of them the table holds (both empty without a selection). Call the action that does it
- `cells-copied` — payload { text, rows, columns, headers }; main field `text` — Fired when the selected cells are copied (the context menu's Copy or Copy with headers, or Ctrl/Cmd+C); carries the text put on the clipboard — a line per row, the cells tab-separated — and its size
- `rows-exported` — payload { file, rows, columns }; main field `file` — Fired when the context menu's Export as CSV saved the rows the table holds; carries the file's name and its size
- `row-action` — payload { name, key, row, detail }; main field `key` — Fired when a row action is used (the rowActions setting); carries the action's name, the row's key, the row and the action's own detail — the standard "favorite" says { active: <the state asked for> }. Call the action that does it
- `more` — payload { offset }; main field `offset` — Fired when the end of the list comes into view and the server has more rows; carries the offset of the next one — call table-view/load with more: true
- `window` — payload { offset, edge }; main field `offset` — Windowed list: fired AHEAD OF TIME, when the rows in view passed three quarters of the ones held — edge "after" (offset: where the next batch begins) or "before" (offset: the first row held) — and when they are not among the ones held — edge "around" (offset: the first row wanted). Store the whole payload ({ set: "<into>.wanted" }) and call table-view/load with window: true
- `position-changed` — payload { position, visible }; main field `position`; written back to the input `position` by itself when that is bound — Fired as the list scrolls, with the first row in view (0-based in the whole list) and how many rows are in view

**Settings** (the template's other keys):

- `columns` — JSON, default [] — Columns { title, property, cell? }; empty = one per field of the first row. cell: { "kind": "tag", "tones": { "Failed": "danger" } } or { "kind": "link", "to": "/demo/runs/{id}" } — with "contextMenu": "browser" a right click on the link opens the browser's own menu (Open link in new tab) instead of the table's
- `rowKey` — text, default "id" — Row property holding each row's stable identity
- `emptyText` — text, default "No rows" — Shown when there are no rows
- `headerFilters` — true or false, default true — Offer each column's filter and sorting in its header (what the column's filter and sortable say)
- `filterRow` — true or false, default false — Show each column's filter IN the table, under its header: a search field for text, a list of values otherwise — always visible, so the table says what it shows
- `columnMenu` — true or false, default true — Offer the column menu above the table: show, hide, reorder and pin the columns, and Reset to bring them back as configured. With it a column is also moved by dragging its header; without it the order cannot change
- `title` — text, default "" — The table's title, shown above it at the left; empty = none
- `filters` — JSON, default [] — Filters of the table's own, shown above it and always in view: [{ "id": "reference", "label": "Reference", "kind": "text" }] — kind "values" (with options: [{ value, label? }]), "text" or "dates". They filter by the same filterIn / filterLike / filterBetween the headers do
- `toolbar` — JSON, default [] — Tools above the table, in order: [{ "name": "reset-filters" }, { "name": "refresh" }, { "name": "button", "params": { "id": "archive", "label": "Archive", "icon": "delete", "needsSelection": true, "confirm": "Archive the rows selected ({count})?" } }] — the standard three — or names the host registered. A button emits toolbar-action with detail { id } and the rows selected; with needsSelection: true it is a bulk action, not to be pressed while no row is selected. Its icon is one of check, close, delete, edit, reload, download, send, play, stop, copy, eye, flag
- `loadingIndicator` — one of "always" | "first", default "always" — When the table shows that it is loading: always — on every fetch, over the rows —, or first — only until the first answer, never saying it is empty meanwhile; later fetches then show nothing (needs the loading input bound)
- `toolbarAlign` — one of "left" | "right", default "right" — Where the bar's filters and tools stand: right (the default) at the bar's right edge, left straight after the title
- `columnStateKey` — text, default "" — The local-storage key the column menu's state is kept under while the columnState port is unbound; empty = one made from the rows path
- `cellSelection` — true or false, default true — Select cells as in a spreadsheet — a click selects one, a drag or Shift+click a rectangle — and offer the right-click menu: Copy, Copy with headers, Export as CSV (a link cell with contextMenu: "browser" keeps the right click on its link for the browser's own menu)
- `cellSelectionKey` — one of "none" | "modifier", default "none" — Which key a press needs to select cells: none (the default) — a plain click or drag selects —, or modifier — only with Command (macOS) or Ctrl / the Windows key held (Shift still reaches from the first cell selected); a press with the key is then the cells' alone and a plain click the row's alone. The right-click menu and Ctrl/Cmd+C are as ever. For a table whose rows are links (rowLink)
- `rowLink` — text, default "" — Make the whole ROW a link: the property of a column whose cell is { "kind": "link" } ("name"). A plain click anywhere on a row, or Enter on it, then emits row-selected and after it link-clicked with that column's address for the row — react to link-clicked with nav/follow, as for the link itself. Empty (the default) = a row click only selects. Set cellSelectionKey to "modifier" with it, so a plain click does not select a cell on the way
- `exportName` — text, default "" — The name of the CSV file the menu's export saves, without .csv; empty = one made from the rows path
- `rowActions` — JSON, default [] — Actions offered at the start of a row while the pointer is over it: [{ "name": "favorite" }] — the standard star, reading the row's "favorite" property (params.property for another) —, [{ "name": "button", "params": { "id": "approve", "label": "Approve", "icon": "check", "pinned": true } }] — an icon the page describes (one of the icons the toolbar setting lists; danger, confirm: a question first; pinned: in view on every row), emitting detail { id } —, [{ "name": "menu", "params": { "items": [{ "id": "archive", "label": "Archive" }, { "id": "delete", "label": "Delete", "icon": "delete", "danger": true, "confirm": "Delete this row?" }] } }] — three dots that open a menu of such actions on a press (their tip is params.label, "More actions" by default; pinned as a button's), each emitting detail { id } under name "menu" — or names the host registered. Each use emits row-action
- `moreActionsText` — text, default "More actions" — The tip of the three dots at the end of a line of the column menu, shown while the pointer is over them; a press opens that column's actions (Pin left, Pin right, Unpin)
- `rowSelection` — one of "none" | "multiple", default "none" — Select ROWS with checkboxes: none (the default), or multiple — a checkbox at the start of every row and one in the header for all the rows held; Shift+click selects a range. What is selected is the selectedKeys input (the rows' keys), every change emits row-selection-changed, and the bar says how many are selected, with Clear
- `wrapCells` — true or false, default false — Let a cell's text wrap onto more lines; off (the default), every cell is one line, cut with an ellipsis where it does not fit its column
- `oneLineHeaders` — true or false, default false — Keep every column header on one line: a title that does not fit its column is cut with an ellipsis, and the pointer over it shows it whole; off (the default), a long title wraps
- `height` — number, default 400 — Height of the scrolling list, in pixels: the most it takes (heightMode max), exactly this (fixed), or the least (fill)
- `heightMode` — one of "max" | "fixed" | "fill" | "fill-cell", default "max" — What the height means: max — the list is as tall as its rows, at most the height; fixed — exactly the height; fill — from where the list starts down to the bottom of the window, never more, never less than the height; fill-cell — the height its layout cell has, under the table's bar (a grid cell, a flex row that takes the page's spare room), never less than the height
- `bottomGap` — number, default 16 — With heightMode fill: the room left under the list, in pixels — the page's padding and whatever stands under the table
- `windowed` — true or false, default false — Hold only a SLICE of a long list: the scrollbar spans the total, and scrolling out of the rows held asks for the slice there (the `window` event) instead of appending — needs the total and offset ports
- `loadingText` — text, default "Loading…" — Shown in place of every row in view that a windowed list does not hold yet (after a jump, a fast scroll) — until the row arrives, so also after a request that failed —, and in the line under the rows while loadingIndicator first awaits the first answer; empty = such places say nothing
- `fetchAhead` — number, default 0 — How many rows before the end of the rows held the next ones are asked for — with batches of 200, 100 asks at row 100. 0 = the list's own rule: when its end comes into view, and for a windowed list past three quarters of the rows held. Windowed: keep it well under the batch size (a batch no larger than this plus the rows rendered is not fetched ahead); the batch before is asked for the same way while scrolling up

**A template that works:**

```json
{
  "inputs": {
    "rows": "preview.rows",
    "total": "preview.total"
  },
  "columns": [
    {
      "title": "#",
      "property": "id",
      "sortable": true
    },
    {
      "title": "Name",
      "property": "name",
      "filter": {
        "kind": "text"
      }
    },
    {
      "title": "Status",
      "property": "status",
      "cell": {
        "kind": "tag",
        "tones": {
          "Success": "success",
          "Failed": "danger"
        }
      },
      "filter": {
        "kind": "values",
        "options": [
          {
            "value": "Success"
          },
          {
            "value": "Failed"
          }
        ]
      }
    }
  ],
  "height": 160
}
```

### `antd-input` — kind `input`

A validated text field; emits every change with the text and its validity

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the current text

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value, valid, message }; main field `value`; written back to the input `value` by itself when that is bound — Fired on every keystroke with the text and whether it is valid

**Settings** (the template's other keys):

- `label` — text, default "Text" — Field label
- `placeholder` — text — Placeholder text
- `type` — one of "text" | "email" | "number" | "password", default "text" — HTML input type
- `validation` — one of "none" | "required" | "email" | "integer" | "url", default "none" — Premade validation rule
- `pattern` — text — Custom rule: a regular expression the text must match
- `patternMessage` — text — Message shown when the custom rule fails
- `rows` — number — Lines of a multi-line field; a single line when absent

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.text"
  },
  "label": "Name",
  "placeholder": "type here"
}
```

### `antd-label` — kind `label`

Static text, or the text at a store path, in a semantic tone

**Inputs** (under `inputs`, each a store path):

- `text` — Store path whose value replaces the static text

**Settings** (the template's other keys):

- `text` — text, REQUIRED — Text to display (used when no text input is bound)
- `tone` — one of "default" | "muted" | "accent" | "success" | "danger", default "default" — Semantic colour role

**A template that works:**

```json
{
  "text": "Sample text",
  "tone": "accent"
}
```

### `antd-list-position` — kind `list-position`

Where a scrolling list stands — rows in view, of how many, as a percent — and a scale to jump along it

**Inputs** (under `inputs`, each a store path):

- `position` — REQUIRED — Store path holding the first row in view, 0-based (what an infinite-table writes as it scrolls)
- `total` — REQUIRED — Store path holding how many rows the list has
- `hasMore` — Store path holding whether the list GOES ON past the total — the total is then the rows known so far (optional; shown as "of 800+", no percent)
- `visible` — Store path holding how many rows are in view (optional; one without it)
- `pageSize` — Store path holding the rows a page, with mode pages (optional; wins over the pageSize setting while it holds a whole number from 1 — bound to the path the rows in view are written to, a page is what is in view)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { position }; main field `position`; written back to the input `position` by itself when that is bound — Fired when the user moves the scale; carries the first row to show

**Settings** (the template's other keys):

- `label` — text, default "Position in the list" — Names the scale for screen readers
- `showRange` — true or false, default true — Show the rows in view and the total: "401–425 of 2 000"
- `showPercent` — true or false, default true — Show how far into the list the rows in view are, in percent
- `vertical` — true or false, default false — Stand the scale upright, the start of the list at its top — for a place beside the list
- `mode` — one of "scale" | "pages", default "scale" — How the position is shown and moved: scale — a slider over the whole list —, or pages — a pagination whose current page follows the list as it scrolls
- `pageSize` — number, default 50 — Rows a page, with mode pages (the list still scrolls: a page is only a way to say where it stands); the pageSize port, when bound, wins
- `showQuickJumper` — true or false, default false — With mode pages, offer a "Go to" field: a page number typed and entered is where the list goes, however far it is

**A template that works:**

```json
{
  "inputs": {
    "position": "preview.position",
    "visible": "preview.visible",
    "total": "preview.total"
  }
}
```

### `antd-menu` — kind `menu`

A side menu whose edge is dragged: as wide as the user made it, a rail of icons when collapsed

**Inputs** (under `inputs`, each a store path):

- `selected` — Store path holding the current item's key (optional; without it no item is current)
- `items` — Store path holding the items (optional; wins over the items setting — a session describes the menu)

**Events** (under `on`, each a list of reactions):

- `selected` — payload { key, href }; main field `key`; written back to the input `selected` by itself when that is bound — Fired when the user picks an item, with its key and its address — call nav/go with the address

**Settings** (the template's other keys):

- `label` — text, default "Menu" — The accessible name of the navigation
- `items` — a list of { key, label, icon, href, disabled, group, children }, default [{"key":"first","label":"First"},{"key":"second","label":"Second"}] — The items, in order
- `width` — number, default 240 — How wide the menu is until the user drags its edge, in pixels
- `minWidth` — number, default 160 — The least width of an open menu, in pixels: dragged narrower, it collapses to its icons
- `maxWidth` — number, default 400 — The most the menu can be dragged to, in pixels
- `stateKey` — text — The name the width and the collapsed state are kept under in local storage; the label by default
- `toggleButton` — true or false, default true — Offer a button at the top of the menu that collapses it to its icons and opens it again; while the menu is collapsed it shows only under the pointer or the keyboard's focus

**A template that works:**

```json
{
  "inputs": {
    "selected": "preview.page"
  },
  "label": "Pages",
  "items": [
    {
      "key": "runs",
      "label": "Runs",
      "icon": "table"
    },
    {
      "key": "settings",
      "label": "Settings",
      "icon": "settings"
    }
  ],
  "width": 200
}
```

### `antd-multi-select` — kind `multi-select`

Several choices from a dropdown; emits every change with all chosen values

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the chosen options' values
- `options` — Store path holding the options [{ value, label? }] (optional; falls back to the setting)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user adds or removes a choice; carries every chosen value

**Settings** (the template's other keys):

- `label` — text — Field label, also the accessible name
- `placeholder` — text, default "Select…" — Shown while nothing is chosen
- `options` — JSON, default [{"value":"one","label":"One"},{"value":"two","label":"Two"},{"value":"three","label":"Three"}] — Options while no options input is bound
- `collapseTags` — true or false, default true — Collapse chosen values that do not fit into +N

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.choices"
  },
  "label": "Choose several"
}
```

### `antd-number` — kind `number`

A number typed or stepped in a field; emits every change (empty = null, not 0)

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the number (null while the field is empty)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired on every change with the number, or null when the field was emptied

**Settings** (the template's other keys):

- `label` — text, default "Number" — Field label, also the accessible name
- `placeholder` — text — Shown while the field is empty
- `min` — number — The smallest number allowed
- `max` — number — The largest number allowed
- `step` — number, default 1 — How far one step goes
- `precision` — number — Decimal places; any when absent
- `prefix` — text — Shown before the number (a currency sign)
- `suffix` — text — Shown after the number (a unit)

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.seconds"
  },
  "label": "Refresh every",
  "suffix": "s",
  "min": 1
}
```

### `antd-pagination` — kind `pagination`

Page navigation over a total number of items; emits every page change

**Inputs** (under `inputs`, each a store path):

- `page` — REQUIRED — Store path holding the current page (1-based)
- `total` — REQUIRED — Store path holding the total number of items
- `pageSize` — Store path holding the page size (optional; falls back to the setting)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { page, pageSize }; main field `page`; written back to the input `page` by itself when that is bound — Fired when the user picks a page or changes the page size

**Settings** (the template's other keys):

- `pageSize` — number, default 10 — Items per page while no page-size input is bound
- `showSizeChanger` — true or false, default false — Let the user change the page size
- `showTotal` — true or false, default true — Show the item range and the total
- `showQuickJumper` — true or false, default false — Offer a "Go to" field: a page number typed and entered is the page shown, however far it is
- `size` — one of "default" | "small", default "default" — Visual density

**A template that works:**

```json
{
  "inputs": {
    "page": "preview.page",
    "total": "preview.total"
  },
  "size": "small",
  "showTotal": false
}
```

### `antd-progress` — kind `progress`

A percentage as a bar

**Inputs** (under `inputs`, each a store path):

- `percent` — REQUIRED — Store path holding the percentage (shown clamped to 0–100)

**Settings** (the template's other keys):

- `label` — text — Caption, also the accessible name
- `tone` — one of "default" | "success" | "danger", default "default" — Semantic colour role
- `showValue` — true or false, default true — Show the percentage next to the bar

**A template that works:**

```json
{
  "inputs": {
    "percent": "preview.percent"
  },
  "label": "Upload"
}
```

### `antd-radio-group` — kind `radio-group`

One choice from a few shown side by side; emits every pick

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the chosen option's value ("" = nothing chosen)
- `options` — Store path holding the options [{ value, label? }] (optional; falls back to the setting)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user picks an option

**Settings** (the template's other keys):

- `label` — text, default "Choose" — Caption, also the accessible name
- `options` — JSON, default [{"value":"low","label":"Low"},{"value":"medium","label":"Medium"},{"value":"high","label":"High"}] — Options while no options input is bound
- `buttons` — true or false, default false — Show the options as a row of buttons instead of radios

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.priority"
  },
  "label": "Priority"
}
```

### `antd-rate` — kind `rate`

A score as stars; emits every pick

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the score (0 = none)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user picks a star, or clears the score (0)

**Settings** (the template's other keys):

- `label` — text, default "Rating" — Caption, also the accessible name
- `count` — number, default 5 — How many stars
- `allowHalf` — true or false, default false — Let the user pick half a star
- `allowClear` — true or false, default true — Picking the chosen star again clears the score

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.stars"
  },
  "label": "Quality"
}
```

### `antd-refresher` — kind `refresher`

Refresh on demand or every N seconds; emits `refresh` for a reaction to act on

**Inputs** (under `inputs`, each a store path):

- `schedule` — REQUIRED — Store path holding the schedule { enabled, interval (seconds) }
- `busy` — Store path that is true while a refresh is in flight (optional; the button spins, ticks are skipped)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { enabled, interval }; written back to the input `schedule` by itself when that is bound — Fired when the user turns auto-refresh on/off or edits the interval; carries the whole schedule
- `refresh` — payload { trigger }; REQUIRED: the page must react to it — Fired on a Refresh click and on every tick while auto-refresh is on

**Settings** (the template's other keys):

- `label` — text, default "Auto-refresh every" — Caption of the on/off checkbox
- `buttonLabel` — text, default "Refresh" — Caption of the manual refresh button

**A template that works:**

```json
{
  "inputs": {
    "schedule": "preview.schedule"
  }
}
```

### `antd-result` — kind `result`

An outcome: a status picture, a title, a detail and one action to take next

**Inputs** (under `inputs`, each a store path):

- `title` — Store path whose value replaces the static title (an empty value shows the static title)
- `detail` — Store path whose value replaces the static detail (an empty value shows the static detail)

**Events** (under `on`, each a list of reactions):

- `clicked` — payload { label } — Fired when the action is pressed, with its label

**Settings** (the template's other keys):

- `status` — one of "success" | "error" | "info" | "warning" | "not-found" | "forbidden" | "failed", default "info" — What happened
- `title` — text, default "Done" — Title while no title input is bound, or it is empty
- `detail` — text — A line of detail while no detail input is bound, or it is empty
- `action` — text — Caption of the one action to take next; none when absent

**A template that works:**

```json
{
  "status": "success",
  "title": "Saved",
  "detail": "Every change is stored.",
  "action": "Back"
}
```

### `antd-select` — kind `select`

One choice from a dropdown; emits every pick

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the chosen option's value ("" = nothing chosen)
- `options` — Store path holding the options [{ value, label? }] (optional; falls back to the setting)

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user picks an option, or clears the choice ("")

**Settings** (the template's other keys):

- `label` — text — Field label, also the accessible name
- `placeholder` — text, default "Select…" — Shown while nothing is chosen
- `options` — JSON, default [{"value":"one","label":"One"},{"value":"two","label":"Two"},{"value":"three","label":"Three"}] — Options while no options input is bound
- `allowClear` — true or false, default true — Let the user clear the choice

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.choice"
  },
  "label": "Choose one"
}
```

### `antd-slider` — kind `slider`

A number picked along a range; emits every move

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the number

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired when the user moves the handle

**Settings** (the template's other keys):

- `label` — text, default "Slider" — Caption, also the accessible name
- `min` — number, default 0 — The range's lower end
- `max` — number, default 100 — The range's upper end
- `step` — number, default 1 — How far one move goes
- `showValue` — true or false, default true — Show the number while moving

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.volume"
  },
  "label": "Volume"
}
```

### `antd-statistic` — kind `statistic`

One number that matters, large, with its title

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the number (or text) to show

**Settings** (the template's other keys):

- `title` — text, default "Total" — What the number is
- `prefix` — text — Shown before the number (a currency sign)
- `suffix` — text — Shown after the number (a unit)
- `precision` — number — Decimal places; the number's own when absent

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.total"
  },
  "title": "Active runs"
}
```

### `antd-steps` — kind `steps`

A pipeline of named steps with one current; a clicked step emits its key

**Inputs** (under `inputs`, each a store path):

- `current` — REQUIRED — Store path holding the current step: its position from 0, or its key
- `failed` — Store path holding whether the current step failed

**Events** (under `on`, each a list of reactions):

- `changed` — payload { current }; main field `current`; written back to the input `current` by itself when that is bound — Fired when the user clicks a step (with `clickable`), with its key

**Settings** (the template's other keys):

- `label` — text, default "Steps" — Caption, also the accessible name
- `items` — a list of { key, label, description }, default [{"key":"first","label":"First"},{"key":"second","label":"Second"}] — The steps, in order
- `direction` — one of "horizontal" | "vertical", default "horizontal" — Side by side, or stacked
- `small` — true or false, default true — The compact size
- `clickable` — true or false, default false — Let the user pick a step by clicking it

**A template that works:**

```json
{
  "inputs": {
    "current": "preview.stage"
  },
  "label": "Pipeline",
  "items": [
    {
      "key": "queued",
      "label": "Queued"
    },
    {
      "key": "running",
      "label": "Running"
    },
    {
      "key": "finished",
      "label": "Finished"
    }
  ]
}
```

### `antd-switch` — kind `switch`

An on/off toggle; emits every change

**Inputs** (under `inputs`, each a store path):

- `checked` — REQUIRED — Store path holding whether it is on

**Events** (under `on`, each a list of reactions):

- `changed` — payload { checked }; main field `checked`; written back to the input `checked` by itself when that is bound — Fired when the user turns it on or off

**Settings** (the template's other keys):

- `label` — text, default "Switch" — Caption, also the accessible name
- `onText` — text — Text inside the switch while on
- `offText` — text — Text inside the switch while off

**A template that works:**

```json
{
  "inputs": {
    "checked": "preview.on"
  },
  "label": "Notifications"
}
```

### `antd-table` — kind `table`

Rows from the store in columns; emits the row a user clicks; filters and sorting in the headers on request

**Inputs** (under `inputs`, each a store path):

- `rows` — REQUIRED — Store path holding the rows (an array of objects)
- `loading` — Store path that is true while rows are being fetched (optional; shows a spinner over them)
- `columns` — Store path holding the columns [{ title, property }] (optional; falls back to the setting) — for a table the SERVER describes
- `selectedKeys` — Store path holding the keys of the rows selected with their checkboxes, ["1", "7"] (optional; with the rowSelection setting — unbound, the table keeps the selection itself and the page only hears of it. BIND IT on a page that acts on the selection: only what is at a store path can be cleared by a reaction or an action)
- `filterIn` — Store path holding the values chosen in the headers, { <property>: [values] } (optional)
- `filterLike` — Store path holding the texts searched for in the headers, { <property>: text } (optional)
- `filterBetween` — Store path holding the periods chosen in the headers of date columns, { <property>: [from, to] } (optional)
- `orderBy` — Store path holding the sort order, { <property>: "ASC" | "DESC" } (optional)
- `filters` — Store path holding the filters shown above the table, [{ id, label?, kind?, options? }] (optional; falls back to the setting)
- `columnState` — Store path holding the column menu's state, { order: [properties], hidden: [properties] } (optional; unbound, the browser's local storage keeps it)

**Events** (under `on`, each a list of reactions):

- `load` — no payload — Fired once when the table appears — call the action that loads its data
- `row-selected` — payload { key, row }; main field `key` — Fired when the user clicks a row; carries its key and the row
- `row-selection-changed` — payload { keys, rows }; main field `keys`; written back to the input `selectedKeys` by itself when that is bound — Fired when rows are selected or deselected with their checkboxes (the rowSelection setting); carries the keys of every row selected and the rows of them the table holds
- `link-clicked` — payload { href, key, property, row }; main field `href` — Fired when the user clicks a link cell; carries the address — call nav/follow
- `filter-changed` — payload { filterIn, filterLike, filterBetween }; main field `filterIn` — Fired when a header filter changes, with everything chosen: filterIn { <property>: [values] }, filterLike { <property>: text } and filterBetween { <property>: [from, to] } (empty ones left out)
- `sort-changed` — payload { orderBy }; main field `orderBy` — Fired when a header is clicked to sort, with the whole order: { <property>: "ASC" | "DESC" } ({} = none)
- `columns-changed` — payload { columnState }; main field `columnState`; written back to the input `columnState` by itself when that is bound — Fired when the user shows, hides or reorders columns in the column menu, or resets them; carries the whole state { order, hidden }
- `refresh` — no payload — Fired when the toolbar's refresh item is used — call the action that asks for the rows again (table-view/load with into)
- `toolbar-action` — payload { name, detail, keys, rows }; main field `keys` — Fired when a tool of the bar acts — the standard "button" (detail: { id }), or a host's item calling act; carries the item's name, its detail, and the rows selected with their checkboxes: their keys, and the rows of them the table holds (both empty without a selection). Call the action that does it
- `cells-copied` — payload { text, rows, columns, headers }; main field `text` — Fired when the selected cells are copied (the context menu's Copy or Copy with headers, or Ctrl/Cmd+C); carries the text put on the clipboard — a line per row, the cells tab-separated — and its size
- `rows-exported` — payload { file, rows, columns }; main field `file` — Fired when the context menu's Export as CSV saved the rows the table holds; carries the file's name and its size
- `row-action` — payload { name, key, row, detail }; main field `key` — Fired when a row action is used (the rowActions setting); carries the action's name, the row's key, the row and the action's own detail — the standard "favorite" says { active: <the state asked for> }. Call the action that does it

**Settings** (the template's other keys):

- `columns` — JSON, default [] — Columns { title, property, cell? }; empty = one per field of the first row. cell: { "kind": "tag", "tones": { "Failed": "danger" } } or { "kind": "link", "to": "/demo/runs/{id}" } — with "contextMenu": "browser" a right click on the link opens the browser's own menu (Open link in new tab) instead of the table's
- `rowKey` — text, default "id" — Row property holding each row's stable identity
- `emptyText` — text, default "No rows" — Shown when there are no rows
- `headerFilters` — true or false, default false — Offer each column's filter and sorting in its header (what the column's filter and sortable say)
- `filterRow` — true or false, default false — Show each column's filter IN the table, under its header: a search field for text, a list of values otherwise — always visible, so the table says what it shows
- `columnMenu` — true or false, default true — Offer the column menu above the table: show, hide, reorder and pin the columns, and Reset to bring them back as configured. With it a column is also moved by dragging its header; without it the order cannot change
- `title` — text, default "" — The table's title, shown above it at the left; empty = none
- `filters` — JSON, default [] — Filters of the table's own, shown above it and always in view: [{ "id": "reference", "label": "Reference", "kind": "text" }] — kind "values" (with options: [{ value, label? }]), "text" or "dates". They filter by the same filterIn / filterLike / filterBetween the headers do
- `toolbar` — JSON, default [] — Tools above the table, in order: [{ "name": "reset-filters" }, { "name": "refresh" }, { "name": "button", "params": { "id": "archive", "label": "Archive", "icon": "delete", "needsSelection": true, "confirm": "Archive the rows selected ({count})?" } }] — the standard three — or names the host registered. A button emits toolbar-action with detail { id } and the rows selected; with needsSelection: true it is a bulk action, not to be pressed while no row is selected. Its icon is one of check, close, delete, edit, reload, download, send, play, stop, copy, eye, flag
- `loadingIndicator` — one of "always" | "first", default "always" — When the table shows that it is loading: always — on every fetch, over the rows —, or first — only until the first answer, never saying it is empty meanwhile; later fetches then show nothing (needs the loading input bound)
- `toolbarAlign` — one of "left" | "right", default "right" — Where the bar's filters and tools stand: right (the default) at the bar's right edge, left straight after the title
- `columnStateKey` — text, default "" — The local-storage key the column menu's state is kept under while the columnState port is unbound; empty = one made from the rows path
- `cellSelection` — true or false, default true — Select cells as in a spreadsheet — a click selects one, a drag or Shift+click a rectangle — and offer the right-click menu: Copy, Copy with headers, Export as CSV (a link cell with contextMenu: "browser" keeps the right click on its link for the browser's own menu)
- `cellSelectionKey` — one of "none" | "modifier", default "none" — Which key a press needs to select cells: none (the default) — a plain click or drag selects —, or modifier — only with Command (macOS) or Ctrl / the Windows key held (Shift still reaches from the first cell selected); a press with the key is then the cells' alone and a plain click the row's alone. The right-click menu and Ctrl/Cmd+C are as ever. For a table whose rows are links (rowLink)
- `rowLink` — text, default "" — Make the whole ROW a link: the property of a column whose cell is { "kind": "link" } ("name"). A plain click anywhere on a row, or Enter on it, then emits row-selected and after it link-clicked with that column's address for the row — react to link-clicked with nav/follow, as for the link itself. Empty (the default) = a row click only selects. Set cellSelectionKey to "modifier" with it, so a plain click does not select a cell on the way
- `exportName` — text, default "" — The name of the CSV file the menu's export saves, without .csv; empty = one made from the rows path
- `rowActions` — JSON, default [] — Actions offered at the start of a row while the pointer is over it: [{ "name": "favorite" }] — the standard star, reading the row's "favorite" property (params.property for another) —, [{ "name": "button", "params": { "id": "approve", "label": "Approve", "icon": "check", "pinned": true } }] — an icon the page describes (one of the icons the toolbar setting lists; danger, confirm: a question first; pinned: in view on every row), emitting detail { id } —, [{ "name": "menu", "params": { "items": [{ "id": "archive", "label": "Archive" }, { "id": "delete", "label": "Delete", "icon": "delete", "danger": true, "confirm": "Delete this row?" }] } }] — three dots that open a menu of such actions on a press (their tip is params.label, "More actions" by default; pinned as a button's), each emitting detail { id } under name "menu" — or names the host registered. Each use emits row-action
- `moreActionsText` — text, default "More actions" — The tip of the three dots at the end of a line of the column menu, shown while the pointer is over them; a press opens that column's actions (Pin left, Pin right, Unpin)
- `rowSelection` — one of "none" | "multiple", default "none" — Select ROWS with checkboxes: none (the default), or multiple — a checkbox at the start of every row and one in the header for all the rows held; Shift+click selects a range. What is selected is the selectedKeys input (the rows' keys), every change emits row-selection-changed, and the bar says how many are selected, with Clear
- `wrapCells` — true or false, default false — Let a cell's text wrap onto more lines; off (the default), every cell is one line, cut with an ellipsis where it does not fit its column
- `oneLineHeaders` — true or false, default false — Keep every column header on one line: a title that does not fit its column is cut with an ellipsis, and the pointer over it shows it whole; off (the default), a long title wraps

**A template that works:**

```json
{
  "inputs": {
    "rows": "preview.rows"
  },
  "columns": [
    {
      "title": "#",
      "property": "id"
    },
    {
      "title": "Name",
      "property": "name"
    },
    {
      "title": "Status",
      "property": "status",
      "cell": {
        "kind": "tag",
        "tones": {
          "Success": "success",
          "Failed": "danger"
        }
      }
    }
  ]
}
```

### `antd-tabs` — kind `tabs`

Tabs, a layout of widgets per tab

A CONTAINER: `tabs` holds a layout, and its templates are nested in its cell.

**Settings** (the template's other keys):

- `tabs` — a list of { key, label, content }, default [{"key":"first","label":"First"}] — The tabs, each with its layout

**A template that works:**

```json
{
  "tabs": [
    {
      "key": "runs",
      "label": "Runs",
      "content": {
        "engine": "react-grid-layout",
        "cells": []
      }
    },
    {
      "key": "history",
      "label": "History",
      "content": {
        "engine": "react-grid-layout",
        "cells": []
      }
    }
  ]
}
```

### `antd-tag` — kind `tag`

Short status text in a semantic tone (a badge or chip)

**Inputs** (under `inputs`, each a store path):

- `text` — Store path whose value replaces the static text (an empty value shows the static text)

**Settings** (the template's other keys):

- `text` — text, default "Tag" — Text while no text input is bound, or it is empty
- `tone` — one of "default" | "info" | "success" | "warning" | "danger", default "default" — Semantic colour role

**A template that works:**

```json
{
  "text": "Success",
  "tone": "success"
}
```

### `antd-timeline` — kind `timeline`

A history: entries in order, each a text with a time and a tone

**Inputs** (under `inputs`, each a store path):

- `items` — REQUIRED — Store path holding the entries [{ text, time?, title?, tone? }]

**Settings** (the template's other keys):

- `mode` — one of "left" | "right" | "alternate", default "left" — Which side of the line the entries sit on
- `reverse` — true or false, default false — The latest entry first
- `pending` — text — Text of an open last entry (something still going on); none when absent

**A template that works:**

```json
{
  "inputs": {
    "items": "preview.history"
  }
}
```

### `demo-code-editor` — kind `code-editor`

A code editor with line numbers; emits every change with the text (for the page "editor")

**Inputs** (under `inputs`, each a store path):

- `value` — REQUIRED — Store path holding the code

**Events** (under `on`, each a list of reactions):

- `changed` — payload { value }; main field `value`; written back to the input `value` by itself when that is bound — Fired on every change with the code

**Settings** (the template's other keys):

- `label` — text, default "Code" — What the editor is named
- `language` — one of "json" | "javascript" | "text", default "json" — The language the code is in
- `rows` — number, default 10 — Lines in view

**A template that works:**

```json
{
  "inputs": {
    "value": "preview.code"
  },
  "label": "Code",
  "rows": 3
}
```

### `status-badge` — kind `status-badge`

A one-word status read from the store

**Inputs** (under `inputs`, each a store path):

- `state` — REQUIRED — Store path holding the status word

**Settings** (the template's other keys):

- `prefix` — text, default "" — Text shown before the status

**A template that works:**

```json
{
  "inputs": {
    "state": "preview.state"
  },
  "prefix": "Run: "
}
```

### Actions (a reaction's `call`)

- `ai/describe` — Put the application's instructions for an AI agent — how a page works, the recipes, the catalog of what is registered — at ai.instructions, as Markdown (for the page "ai")
- `ai/download` — Save one of the application's files for an AI agent — the instructions as text, the catalog as data (for the page "ai")
  - `file` — one of "instructions.md" | "catalog.json", REQUIRED — Which file: the instructions as one text, or the catalog as data
- `archive/set-favorite` — Mark the run a row action named "favorite" was used on as a favourite, or not (detail.active), on the server and in <into>.data — infinite-list.data unless the reaction says another list (with: { into })
- `clear-selected-run` — Forget the selected run (for the page "pagination")
- `filters/sync-suites` — Offer the suites of the chosen applications (filters.applications); drop chosen suites that no longer belong (for the page "pagination")
- `log-event` — console.log the event (debugging)
- `nav/follow` — Open the address the event carries (a table's link-clicked)
- `nav/go` — Open another page: with { to: "/demo/pagination" }
- `reset-counter` — Set demo.counter back to 0
- `run/load` — Request the run named by the address (route.params.runId) into run.data — for the page's load reaction (for the page "run")
- `runs/delete-selected` — Delete the run at pagination.selected on the server (Wirework admins only) (for the page "pagination")
- `runs/open-selected` — Open the page of the run at pagination.selected (nothing happens while none is selected) (for the page "pagination")
- `runs/retry` — Run the page's run (route.params.runId) again on the server with the reason at run.retry.reason, then load it again (for the page "run")
- `selection/act-on-row` — Do what a row's button, or an item of its three dots' menu, says to that invoice — detail.id "mark-paid", "mark-sent" or "remove" — in selection.rows, and say it at selection.last (for the page "selection")
- `selection/act-on-selected` — Do what a tool of the invoices' bar says to the rows selected (the event's keys): the button "mark-paid" or "remove", the button "restore" (the list as it began), or the reminder the page's own tool asks for — and say it at selection.last (for the page "selection")
- `settings/reset-all` — Put every setting back to its default (for the page "settings")
- `table-view/load` — Load a table the server describes: with { url, into } declares it (columns, filters, rows and total land under <into>); with { into } re-requests it
  - `url` — text — Address of the table's view API, e.g. /api/v1/view/runs
  - `into` — text, REQUIRED — Where this table view lives in the store, e.g. builder.table — the table then reads builder.table.data, .columns and .loading (its suggested paths)
  - `metadata` — true or false — Send metadata: true — the server describes the table (columns, filter values). Off: rows only. Not set: automatic (asked with a url, or while no columns are known)
  - `more` — true or false — More: append the rows after those held (an infinite list's `more`). Off or not set: replace them
  - `window` — true or false — Window: load what <into>.wanted names (a windowed list's `window`) — the batch after or before the rows held joins them, a slice around a row replaces them. Off or not set: the page asked for
  - `pageSize` — number — Rows per request (default 50)
  - `columns` — JSON — Per column id: { "id": { "required": true } } keeps a column out of reach of the column menu's hiding; { "inbound": { "hidden": true },"state": { "title": "Result", "cell": { "kind": "tag", "tones": { "Failed": "danger" } } }, "id": { "cell": { "kind": "link", "to": "/demo/runs/{id}" } } } — a link needs the table's reaction link-clicked → nav/follow, and with "contextMenu": "browser" beside "to" a right click on it opens the browser's own menu, not the table's
  - `filters` — JSON — Per column id: false for no filter, or { "label": "Suite", "values": ["a", "b"] }; for a date column { "time": false } filters by whole days instead of a date and a time
  - `request` — JSON — Sent with every request: { "filterIn": { "state": ["RUNNING"] }, "orderBy": { "job_id": "DESC" } }
  - `countRows` — true or false — Count rows: off — the server is not asked for the total; it is unknown until the end of the list is reached (for a long list a server counts slowly). On or not set: asked with every request

### `table/toolbar-items` — A tool in the bar above a table

Names a widget of kind `table`, `infinite-table`, `grid-table` may use:

- `reset-filters` — standard
- `button` — standard
- `refresh` — The application's own Reload, in the standard one's place on the grid table
- `top` — A button “Back to top”: the list is asked for again from its first rows (for the page "ag-grid")
- `selection-remind` — A menu “Remind…”: a reminder about the rows selected, sent by email or by SMS (detail.by) (for the page "selection")

### `table/row-actions` — An action on every row of a table

Names a widget of kind `table`, `infinite-table`, `grid-table` may use:

- `favorite` — standard
- `button` — standard
- `menu` — standard
- `mark` — A button “Mark” on a row: it tells the page which row, and the page's reaction decides what that means (for the page "ag-grid")

### `table/cells` — What a table shows in a cell no standard cell kind can

Names a widget of kind `table`, `infinite-table`, `descriptions`, `grid-table` may use:

- `copy` — The value with a Copy button that puts it on the clipboard
- `run-status` — A run's state as a tag, with the failure's message in a tooltip

### `table/menu-filters` — A filter in the grid table's Filters menu

Names a widget of kind `grid-table` may use:

- `values` — standard
- `dates` — standard
- `text` — The application's own text filter, in the standard one's place in the filters menu
- `failed-only` — A switch “Only failed runs”: the Status filtered by Failed alone (for the page "ag-grid")

### `menu/icons` — An icon a menu's item shows

Names a widget of kind `menu` may use:

None.

### Predicates (a condition's `is`)

- `contains` — "<path> contains <to>": the value, as text, contains the given text (case-sensitive)
- `empty` — "<path> is empty": nothing to show: no value, null, an empty text, an empty list or an empty object
- `equal` — "<path> equals <to>": the value, as text, equals the given text (5 equals "5")
- `false` — "<path> is false": the value is exactly false (a missing value is neither true nor false)
- `greater` — "<path> is greater than <to>": the value is a number, or text that is one, greater than the given number
- `less` — "<path> is less than <to>": the value is a number, or text that is one, less than the given number
- `one-of` — "<path> is one of <to>": the value, as text, equals one of the given values
- `runs/retryable` — "<path> can be retried": A failed run the server would accept again (its id is even)
- `true` — "<path> is true": the value is exactly true (a missing value is neither true nor false)
- `user/has-role` — "<path> has the role <to>": The list of roles at the path contains the given role name (for app.user.roles)

### Appearances (`appear`, `disappear`)

- `drop` — Drops in from above
- `fade` — Fades in
- `flip` — Flips open from the top
- `slide-down` — Slides down into place
- `slide-up` — Slides up into place
- `zoom` — Grows into place

### Layout engines

A layout's shape is its engine's own. Each is shown holding one cell:

#### `css-grid`

```json
{
  "engine": "css-grid",
  "areas": [
    "example"
  ],
  "cells": [
    {
      "id": "example",
      "widget": "<a widget type>",
      "model": "widgets.<page>.example",
      "template": "default"
    }
  ]
}
```

#### `flex-rows`

```json
{
  "engine": "flex-rows",
  "rows": [
    {
      "cells": [
        {
          "id": "example",
          "widget": "<a widget type>",
          "model": "widgets.<page>.example",
          "template": "default"
        }
      ]
    }
  ]
}
```

#### `flexlayout`

```json
{
  "engine": "flexlayout",
  "cells": [
    {
      "id": "example",
      "widget": "<a widget type>",
      "model": "widgets.<page>.example",
      "template": "default"
    }
  ],
  "model": {
    "global": {},
    "layout": {
      "type": "row",
      "children": [
        {
          "type": "tabset",
          "id": "main",
          "children": [
            {
              "type": "tab",
              "id": "example",
              "name": "example",
              "component": "cell"
            }
          ],
          "selected": 0
        }
      ]
    }
  }
}
```

#### `gridstack`

```json
{
  "engine": "gridstack",
  "cells": [
    {
      "id": "example",
      "widget": "<a widget type>",
      "model": "widgets.<page>.example",
      "template": "default",
      "x": 0,
      "y": 0,
      "w": 12,
      "h": 2
    }
  ]
}
```

#### `react-grid-layout`

```json
{
  "engine": "react-grid-layout",
  "cells": [
    {
      "id": "example",
      "widget": "<a widget type>",
      "model": "widgets.<page>.example",
      "template": "default",
      "x": 0,
      "y": 0,
      "w": 12,
      "h": 2
    }
  ]
}
```
