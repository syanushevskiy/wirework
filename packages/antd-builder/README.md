# @wirework/antd-builder

The Wirework page builder as Ant Design components: the customize bar (the
page's views, who it is customized for, Edit layout and the page as a
file), a palette of live widget previews, the shared widget form
(input ports, settings, per event the write-back it does by default and
its list of reactions, each with the chosen action's parameters, and the
"Show when" rows of the condition under which the widget shows), and a
panel that edits a placed widget. Render-only throughout — every piece of
state comes from `@wirework/builder`'s hooks, which this package is the
reference implementation of.

Peers: `react`, `antd`, `@ant-design/icons`. Depends on `@wirework/builder`,
`@wirework/react`, `@wirework/engine`, `@wirework/schema` and CodeMirror
(`@codemirror/*`).

```ts
import "@wirework/antd-builder/styles.css"; // after antd's reset and @wirework/react/styles.css
import { CustomizeBar, WidgetBuilder, WidgetEditor } from "@wirework/antd-builder";
```

- `CustomizeBar` (doc/ADR/0026-customization-ux.md) takes what
  `usePageToolbar` returns (`toolbar`) and, optionally, what `usePageViews`
  (`views`), `usePageExport` (`exporting`), `usePageImport`
  (`importing`) and `usePageInstructions` (`instructing` — "Export AI
  instructions…": the text an AI assistant is handed to change this page,
  doc/ADR/0032-ai-instructions.md; give `usePageInstructions` the exported
  `AI_HAND_BACK` as `handBack` — it names this bar's menu — and
  `usePageViews`' `shown` as `shown`) return, and `texts`
  over `DEFAULT_CUSTOMIZE_TEXTS`. One bar
  above the page: **View** — the list grouped into Shared, role and Personal
  views with their kinds as chips, and an **Actions** menu (Save as a new
  view, Rename, Share as a file, Import a view, Delete view, each locked one
  saying why under its name) —; **Customizing for** — Only me, Everyone or a
  role, each with a line saying what it means, and "Add a role…" at its
  foot —; the layout engine; **Edit layout**; and a **⋯** menu with the page
  as a file (export, import). While editing, a banner under it says what is
  edited, for whom and how many changes are unsaved, with Discard and Save.
  Every action asks in a dialog, every success is a toast, and nothing that
  would throw changes away happens without asking.
- `PageStructure` (doc/ADR/0033-page-structure-as-text.md) goes AROUND the
  page, and takes what `usePageStructure` returns (`structure`) — which the
  bar is given too. Edit layout then opens on the page's structure as text, a
  CodeMirror editor in the page's place, with Copy and Edit by drag and drop
  in the banner; the page, and whatever else is inside, stays mounted under
  it, and Edit as text leads from there to the text again. The editor's code
  is a chunk of its own, asked for when it is first shown.
- `useDiscardGuard(toolbar, texts)` is that question on its own, for what
  ends an edit from OUTSIDE the bar — a host's sign-in, its router leaving
  the page: `guarded(action)` asks before running it while changes are
  unsaved, `ask(discard, keep)` says which was answered, `holder` is
  rendered once; while changes are unsaved the browser asks before the page
  is reloaded or closed.
- `WidgetBuilder` takes the registries, the store, the actions, the
  predicates a condition may pick (optional: the standard ones alone), the
  page name, `addLock` (why adding is not offered right now, or
  `undefined`), `lockTexts` (its words, `DEFAULT_ADD_LOCK_TEXTS` unless you
  say otherwise) and `onAdd`. One card, "Add a widget": **1 · Choose a
  widget** (the catalog, each widget named in plain words; a pick closes it
  at once and the chosen widget's card takes the focus), **2 · Set it
  up** (the chosen widget as a card with Change, the form in sections), and
  **Add to page** at the foot — while it cannot be pressed it says what is
  still needed (`stillNeeded` / `gapText` word the form's `missing`, and the
  line is Add's description); an added widget is a toast. `widgetTitle`
  names a widget in plain words ("Infinite table") — exported with
  `gapText` and `stillNeeded` for a host's own UI. `WidgetEditor` says what
  Save still needs the same way (`widget-save-missing`).
- `WidgetEditor` takes the cell, the store, the actions, the predicates,
  `bindingsLocked`, optionally `templates` (the builder's `TemplateChoice`:
  the cell's widget templates to pick from when editing for a role, shown
  as `cell-template`) and `onSave` / `onCancel`.
  It is a panel the host places above the page, never a drawer over it.

The edit session and where pages are saved are the host's — see
`@wirework/builder`.

## The test-id contract

These components expose `data-testid`s that a suite drives the builder
through: `layout-toolbar` (with `data-mode`), `layout-crumbs`,
`layout-crumb`, `engine-select`, `engine`, `page-edit`, `edit-lock-reason`
(its reason when locked, the button's `aria-describedby`), `edit-banner`,
`edit-banner-note`, `page-save`, `page-cancel`, `pending-changes`,
`page-structure`, `page-structure-text` (the editor's text field),
`page-structure-copy`, `page-structure-back`, `page-structure-show`,
`page-structure-problem`, `page-structure-page` (what is under the text),
`edit-target` (with `data-audience`), `edit-audience`, `audience-option`
(with `data-audience`), `add-role`, `add-role-problem`, `page-views`, `page-view-select` (with
`data-kind`), `page-view-kind`, `view-actions` (three dots and no word) and
the actions in its menu `view-save-as`, `view-rename`, `view-share`,
`view-import`, `view-delete` (a locked one's reason `<id>-reason`) and its
"Admin" submenu `view-admin`, `page-view-panel` (with
`data-panel`), `view-name`, `view-audience`, `view-json`, `view-drop`,
`view-copy`, `view-download`, `view-problem`, `view-apply`, `view-cancel`,
the page's file in the "Admin" submenu `page-export-open`,
`page-import-open` (each with `<id>-reason`; the submenu is there only when
the bar is given `exporting` / `importing` — give them to administrators
only, the bar knows no roles; a bar given no `views` keeps them in a menu
of its own, `page-actions`), `page-export-panel`,
`page-export-json`, `page-export-copy`, `page-export-download`,
`page-export-close`, `page-import-panel`, `page-import-json`,
`page-import-summary`, `page-import-problem`, `page-import-warnings`,
`page-import-choose`, `page-import-apply`, `page-import-close`,
`page-ai-open` (with `page-ai-open-reason`), `page-ai-panel` (with
`data-all`), `page-ai-text`, `page-ai-all`, `page-ai-copy`,
`page-ai-download`, `page-ai-close`,
`widget-builder`, `add-widget`,
`add-widget-locked`, `add-widget-missing`, `widget-selected` (with
`data-widget`), `widget-change`, `widget-inputs`, `widget-palette`, `widget-search`,
`widget-browse`, `widget-card`, `widget-editor`, `cell-template`, `widget-save`,
`widget-cancel`, `bindings-locked`, `widget-conditions`,
`widget-conditions-always`, `widget-condition` (with `data-index`), and per
field `port-input-<port>`, `setting-<name>` (a named list's entries under
it: `setting-<name>-label`, `setting-<name>-2-label`, an entry's other
fields by name, `setting-<name>-remove`, and `setting-<name>-add`;
`setting-item` with `data-setting` and `data-index` per row), `reaction-<event>-<part>`,
`condition-<part>` (`condition-2-<part>` for the second row: `path`, `is`,
`to`, `not`, `sentence`, `problem`, `remove`, `expression` for saved words
the form cannot read; inside a constructor `condition-part-<at>-<part>`
for a test at its place — `0`, `1.0` — and `condition-group-<at>-<part>`
for a group — `root` for the first — with `join`, `not`, `add-test`,
`add-group`, `remove`; `condition-add` for the section and
`condition-appear` / `condition-disappear` for how a conditional widget appears and disappears) — built by the helpers of `@wirework/antd-builder/ids`, which a
suite imports without the components. Renaming any of them is a breaking
change.
