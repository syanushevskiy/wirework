# ADR-0003: Layout engines — plugins, one page session, edits routed to a target

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

The core knows no layout. A page template names its engine, and a registered
plugin owns the template's shape, its operations and its renderer. Five
engines are shipped: react-grid-layout, flex rows, CSS grid, gridstack,
FlexLayout. There is no conversion between engines. A page is edited in one
session of pure ops, nothing written until Save, and every op is routed to an
edit target. Built and tested; three limitations wait for decisions.

## 2. Problem

**Goal.** Different pages need different layouts. A dashboard wants tiles
you drag and resize. A form wants rows. A work screen wants panels you
dock. We want all of these — and we do not want to be stuck with one
layout library for ever.

**Context.** There are many layout libraries, and each is good at one
thing. Teams replace them more often than any other part of the screen,
and each library saves a page in a format of its own. If our core knew
one library, replacing it would mean rewriting every page and every
widget.

**Scope.**

- In: where a page's layout is stored; how a layout library is added as
  a plugin; how a page is edited (drag, resize) and saved.
- Not in: converting an existing page from one layout library to
  another; layouts inside a card (ADR-0009).

**Acceptance criteria.**

- Each page says which layout engine it uses.
- A new layout engine is added as a separate package, with no change to
  the core or to any widget.
- Every widget works in every layout engine.
- Editing a page is safe: nothing is saved until the user presses Save,
  and Cancel puts everything back.
- A change is saved for whom the editor chose: everybody, one role, or
  only themselves.
- If a page's layout cannot be read, the user sees a message that says
  why — not an empty screen.

## 3. Details

### Plugin contract (`@wirework/schema`, `contracts/layout-engine.ts`)

```ts
interface LayoutEngine<T extends PageViewModel, C, TRenderer> {
  name: string; // page templates: { engine: "<name>", ... }
  template: Validator<T>; // the engine OWNS the template shape
  cells(template: T): CellBase[]; // identity + widget binding, stable order
  appendCell(template: T, cell: CellBase, size?: CellSize, place?: NewCellPlace): T; // "tall": twice the room
  spotFor?(template: T, place?: NewCellPlace): string | undefined; // where that would be, in words
  removeCell(template: T, cellId: string): T;
  placeCell?(template: T, cellId: string, like: T): T; // the cell put back where `like` has it
  applyChange(template: T, change: C): T; // renderer-reported change, PURE
  empty(): T; // what a builder starts from
  validate?(template: T): string[]; // e.g. "cell exceeds the grid"
  renderer: TRenderer; // opaque to the core
}
```

- `C` is the engine's own change payload: placements by id for a grid, a whole
  model document for a docking layout.
- The core never looks inside a template. `PageViewModel` in the core is only
  `{ engine: string }` plus whatever the engine validates.
- `appendCell`'s `size` is a HINT: the builder asks for a `"tall"` cell when
  the widget holds a layout of its own (doc/ADR/0009-containers.md) or says
  `cellSize: "tall"` in its contract, as a text editor does. The grid
  engines give it twice their rows; an engine whose cells size to content
  ignores it.
- `appendCell`'s `place` is where a person pointed, in the engine's own form:
  its editor hands it out (`onNewWidget`) and nothing else reads it. An engine
  that cannot use it — any more, or at all — puts the cell where it would
  without.
- `spotFor` is OPTIONAL: what a person calls the spot `appendCell` would take,
  for a builder to say before the widget is there. In an engine without it
  that is after everything else.
- `placeCell` is OPTIONAL: a cell a person hid and shows again goes back to
  its place and size, and what stands there now makes room (doc/ADR/0026-customization-ux.md,
  "Hidden, not gone"). `like` is another layout of the same engine that has
  the cell. The grid engines and flex rows have it. In an engine without it
  the cell is appended.

The React adapter narrows the renderer slot (`ReactLayoutEngine`,
`defineLayoutEngine`) to a component receiving `LayoutRendererProps`:

```ts
{ template: T; cells: ResolvedCell[]; cellById; editable: boolean;
  onChange?(change: C): void;
  renderCell(cell): ReactNode;            // widget in its boundary, cell-scoped emit, read-only store
  renderChrome?(cell): ReactNode;         // edit-mode Edit/Remove actions — the engine PLACES them
  titleOf?(cellId): string;               // what a handle or a tab calls the cell; its id when absent
  onNewWidget?({ place, beside, opener }) } // a new widget is wanted at a place of this engine's
```

An engine that draws with a library may leave it out of what every visitor
downloads: `load: () => import("./MyView")` in place of `renderer`, the
module's default export being the component (ADR-0018, "Layout engines").
Then nothing but that module may import the library. `places(template)`,
optional, says where the widgets will stand, as CSS lengths, for the page to
show meanwhile. The three shipped engines with a library have a second entry
for this, `/lazy`: the same engine, its library late.

### Registry and checks

- The engine registry (`createLayoutEngines`) is as strict as the widget one.
- `resolveTemplate(engines, raw)` validates the core shape, finds the plugin,
  validates the template with it, lists its `cells` (a plugin that throws
  there is a problem, not a crash) and runs the plugin's `validate`. Resolve,
  validation and editors share it, so they cannot disagree.
- A page whose engine is unknown, or whose template the engine rejects,
  renders a page problem.
- `validate` findings are errors at boot and WARNINGS on the render plan
  (`plan.warnings`, shown above the page).
- A renderer that throws is caught by a page-level boundary: the host and its
  tools stay usable.
- `layoutEngineProblems(engine)` (`@wirework/engine`) checks what the
  operations DO: `empty()` valid and cell-less, `appendCell` keeps identity
  and order (at a place it does not know, too), `removeCell` removes exactly one and ignores unknown ids,
  `placeCell` puts a removed cell back as it was, no operation mutates its
  input. Every engine package's unit tests run it.

### Engines shipped

| Package                              | Template                                                                              | Change payload                                                                         | `validate`                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `@wirework/engine-react-grid-layout` | `{ engine, cols?, rowHeight?, cells: [{ id, widget, model, template, x, y, w, h }] }` | placements by id                                                                       | cells fit the column count                                                                              |
| `@wirework/engine-flex-rows`         | `{ engine, rows: [{ classes?, cells: [{ ..., classes? }] }] }`                        | a cell's or a row's classes, or a cell moved to a row and index                        | names unknown classes                                                                                   |
| `@wirework/engine-css-grid`          | `{ engine, areas, emptyAreas?, columns?, rows?, gap?, cells }`                        | the whole picture (with the tracks and the empty areas that change with it), or tracks | a non-rectangle, a token that is no cell and no empty area, a cell with no slot, a size that is not CSS |
| `@wirework/engine-gridstack`         | `{ engine, cols?, cellHeight?, cells: [{ ..., x, y, w, h }] }`                        | the `change` event's nodes                                                             | —                                                                                                       |
| `@wirework/engine-flexlayout`        | `{ engine, cells, model }`                                                            | the library's whole model document (`onModelChange` → `toJson()`)                      | tabs and cells match                                                                                    |

- **react-grid-layout.** Edit-mode chrome sits in the drag-handle bar; the
  buttons are excluded from the drag through the library's `cancel` selector.
- **Flex rows** (doc/ADR/0010-flex-rows.md). Each row is a flexbox. A row's
  and a cell's `classes` are Tailwind's layout class names, turned into style
  by the engine's own table. Edit mode: a bar per row and a handle per cell,
  each with a field for the classes; chrome sits in the handle. A cell is
  moved by DRAG: dropped on another cell the two swap, on its side it goes
  beside it, on the strip between rows it takes a row of its own. Sizes stay
  classes.
- **CSS grid** (doc/ADR/0013-css-grid.md). A grid of SLOTS. `areas` is CSS's
  own `grid-template-areas`, one string per row, its tokens the cells' ids and
  `.` an empty slot — the cell's id IS its area. CSS silently drops a picture
  with a non-rectangle, so the renderer leaves it unset. `emptyAreas` are the
  areas drawn before there is a widget for them. Edit mode: the page's own
  grid with a head per row and column (its menu has the size), a "+" between
  two heads, and a bar with the chrome and resize edges per item. A drop on
  another widget SWAPS the two, one on the line between two rows makes a row —
  nothing is refused. Loaded with the first edit (ADR-0018).
- **gridstack.** The library OWNS the item DOM: each cell's content (chrome +
  widget) is portalled into the content element gridstack creates (static
  `renderCB`), and `load()` syncs items by id. Written against the contract
  with no core, schema or adapter change.
- **FlexLayout.** A TREE layout (docking tabsets), every cell a tab whose id
  is the cell id. No coordinates. `cells()` is the cell list kept beside the
  model; the chrome goes into each tab header through `onRenderTab`. The
  library writes its document its own way — with ids it makes up, the
  renderer's settings and the tabset pressed last, without what is a default —,
  so `asWritten` (`tree.ts`) puts only what the user changed into the document
  as it was written: the text of the page (doc/ADR/0033-page-structure-as-text.md)
  shows nothing else as a difference. Pressing the tab that is in front is no
  change; opening another is, for the document says which is in front. A
  splitter is one change, reported when it is let go. A pane left alone in its
  row takes the row's place and size, so a weight written for it in there goes
  with the next change: what is saved is what was seen.

Each engine package ships its own stylesheet; a host imports the adapter's
plus one per engine. `@wirework/react` depends on no layout library.

### Adding an engine

A new package:

1. define the template schema;
2. implement the operations (`empty`, `cells`, `appendCell`, `removeCell`,
   `applyChange`, optional `placeCell` and `validate`);
3. write the renderer against `LayoutRendererProps`, in a module of its own
   where it brings a library (`load`, above);
4. scope the stylesheet under the renderer's own root class (engines share
   item class names);
5. add a unit test asserting `layoutEngineProblems(engine)` is empty;
6. register the plugin in the host and import its stylesheet there.

No core, schema or adapter change.

### Renderer gotchas

- Rebuild a library's own model object only when the template CONTENT changes
  (compare the document, not the reference), and not for the change the library
  itself reported: rebuilding on every change replaces DOM under a press in
  flight, and the click on a chrome button is lost.
- The adapter's chrome buttons stop `pointerdown` / `mousedown` propagation,
  so a library never starts a drag or a pointer capture from a press on them.
  Grid libraries also get a `cancel` selector.
- A library that reports its whole document (FlexLayout) may report from an
  instance that predates the last template edit: `applyChange` must reconcile
  the document with the cell list, the source of truth.
- DOM-owning libraries (gridstack) get React content through portals into the
  elements they create. Lazily mounting libraries (FlexLayout tabs) render
  only what has been shown — tests must not count DOM cells as "cells in the
  template".

### Choosing an engine

A layout's engine is a FREE CHOICE until its first widget is placed: the
bar's select replaces the empty template with the chosen engine's `empty()`.
Once a cell exists the engine is locked and the select is gone: the engine is
a word of the page's structure as text. There is no conversion between
engines: a different engine is a different template.

### Editing: one session, replayed ops

`PageView` takes `editable`, `onLayoutChange(change)`, `onEditCell(id)` and
`onRemoveCell(id)`. In edit mode the engine's interactive editing is on and
every cell shows the adapter's chrome (Edit, Remove) where the engine puts it.

The host runs ONE session:

- "Customize for …" starts it (doc/ADR/0026-customization-ux.md);
- each drop or resize, widget save and removal, a widget added or shown again,
  becomes a pure op;
- the page renders the store's current trees with the ops replayed on top (an
  inspector edit made meanwhile shows through);
- Undo takes back the ops of the last press, Redo gives them back
  (`useEditHistory`: what a library reports of the change just made belongs
  to the press that made it);
- "Save for …" commits the replayed result; "Discard" drops the ops.

Nothing is written until Save. A widget edit opens the shared widget form in a
dialog beside the widget (doc/ADR/0026-customization-ux.md, "Adding a widget"),
prefilled from the cell's resolved view model.

### Where edits go

Every op is routed by an EDIT TARGET.

**user** — the user overlay is on.

- Page-template ops edit what the user SEES: one of the user's OWN templates
  (`userViewModels.pages.<page>.templates.<name>`) in place while it is the
  page `view`; otherwise a fresh copy of the shown prebuilt template named
  "my-own" ("my-own-2", … when taken), selected as the view
  (doc/ADR/0006-page-views.md).
- Widget edits become per-cell SETTINGS overlays
  (`...cells[<cellId>].settings[<template>]`).
- A layout INSIDE a container (doc/ADR/0009-containers.md) is a setting of the
  container: "Edit content" writes the user's own copy of it there
  (`cells["card-1"].settings.default.content`), and the widgets inside are
  customised under their chain keys (`cells["card-1/button"]`).
- The overlay never carries `inputs` or `on` — the schema rejects them. The
  editor shows ports and reactions read-only there.
- The base view models never change. Turning the overlay off shows the
  original page and ends any session.
- An overlay that fails its schema is ignored as a whole, and the page says so
  (`plan.overlayProblem`) — also while a layout inside a container is edited.
  It is kept as it is: with it on, editing is locked (`EditLock`
  `"refused-data"`, ADR-0019) on every page, and every page has the way out
  (ADR-0026, "Back to the original").
- A user's own layout holds the page's cells and no others: one it brings is
  a problem in its place (`foreign-cell`, ADR-0019).

**base** — the overlay is off.

- Ops rewrite the base view models: the page template and the widget template
  at `cell.model`.
- Removing a builder-owned cell also drops its template when nothing else
  references it (a user's own template counts).

A third target, a ROLE's layer, is doc/ADR/0012-roles.md.

On the builder page:

- the overlay is UNAVAILABLE until the shared page holds a widget, and a visit
  starts with it off;
- ADDING a widget always changes the shared page, so Add waits while the
  overlay is on — the overlay carries settings, view and layout only;
- a user's view is a COPY of the layout, so a widget added to the shared page
  afterwards does not show in it, and one removed from the shared page leaves
  a note in its place there.

`pageTemplates(viewModels, userViewModels, page)` layers user templates over
base ones (same name → user wins). Resolve and boot validation both use it, so
a user template is validated exactly like a base one. Widget customisation is
keyed by CELL id, so two cells of one widget stay independent.

### Known limitations (decisions pending)

- Saving materialises defaulted settings (the form is prefilled from the
  resolved view model), so "blank means default" holds for the builder only;
  an overlay becomes a full copy rather than a diff.
- On the user target settings are deep-merged, so a blanked setting cannot
  UNSET a base value.
- Flex rows know no responsive variants (`md:`) — doc/ADR/0010-flex-rows.md.

On the builder page "Add widget" waits for an open page edit to end (Save or
Discard first). On an application's page a widget is added IN an edit, as a
change of it (doc/ADR/0012-roles.md).

### How it is tested

`e2e/features/layout.feature`, `overlay.feature`, `builder.feature`,
`flex-rows.feature` and `css-grid.feature`; `layoutEngineProblems` in every
engine package's unit tests.

## 4. Options weighed

| Option                     | Verdict                                                                                                                                                                                                                               |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A layout the core knows    | Dropped. One library as a constant of the core and the adapter is refused by the requirement itself: the library is a choice, so the template's shape and the renderer cannot belong to the core.                                     |
| Conversion between engines | Dropped. Moving one page from one engine's template to another's is not offered: a different engine is a different template.                                                                                                          |
| Engines as plugins         | Chosen. A template names its engine; a plugin owns the shape, the operations and the renderer. Costs a contract every engine implements and a package per library; gridstack and FlexLayout needed no core, schema or adapter change. |
