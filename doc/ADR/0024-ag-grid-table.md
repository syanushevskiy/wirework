# ADR-0024: A table on AG Grid — the same table, another grid, and a filters menu

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

A package of its own, `@wirework/ag-grid`, holds one widget: the infinite
table rendered by AG Grid's COMMUNITY edition. It does what the antd tables
do because the same code decides — their hooks and chrome, exported as a
TABLE KIT — and AG Grid only draws the rows. It implements a contract of its
own, `grid-table`: the `infinite-table` plus a FILTERS MENU a host registers
filters in. Its code is lazy. Built, with a demo page and scenarios.

## 2. Problem

**Goal.** Some customers have standardised on AG Grid, a popular data
grid. They get a Wirework table drawn by AG Grid that behaves exactly
like our other tables — without buying AG Grid's paid edition, and
without us building every table feature a second time.

**Context.** "Does it work with AG Grid?" is one of the first questions
from customers with data-heavy screens. The obvious answer — write a
second table from scratch — would mean building and maintaining every
feature twice, and the two tables would slowly start to behave
differently.

AG Grid's free edition draws rows and columns fast. But what our users
rely on — a right-click menu, selecting cells, copying, choosing
columns, filtering by a list of values — is only in the paid edition.

**Scope.**

- In: our endless table drawn by AG Grid's free edition, with everything
  our tables have: filters in the column headers, the column chooser,
  the right-click menu for cells. Plus one new thing: a "Filters" menu
  where a customer's team adds filters of their own.
- Not in: AG Grid's paid edition; AG Grid's own filters and menus;
  resizing columns by dragging.

**Acceptance criteria.**

- Everything our endless table can do, the AG Grid table can do, and the
  same automated tests pass on both.
- A page switches from one table to the other by changing one word.
- The "Filters" menu offers our standard filters and a customer's own,
  and what is chosen there also shows in the headers and the bar.
- No part of AG Grid's paid edition is installed.
- AG Grid's code is downloaded only on pages that show this table.
- A list of ten thousand rows scrolls smoothly.

What the decision rests on:

- **The community edition lacks what the tables have.** A context menu, a
  range selection, the clipboard, a columns panel and a filter by a set of
  values are all `ag-grid-enterprise`. What it has is the grid: rows and
  columns rendered fast, pinned columns, a custom component for a cell and
  for a header.
- **The tables' logic is already apart from antd's Table.** Guidelines keep
  components render-only: the column state, the filter choice, the cell
  selection, the toolbar, the row actions, the row window's arithmetic are
  hooks and pure functions; antd's Table is told what to show.
- **A table never fetches.** Rows are in the store; the table emits `more`
  or `window`, a reaction calls the loader. The server filters and sorts.
- **A page's bundle has a budget** (ADR-0018): AG Grid is about a megabyte.

## 3. Details

### The package and the kit

- `@wirework/ag-grid` depends on `ag-grid-community` and `ag-grid-react` and
  never on `ag-grid-enterprise`. Its entry holds the contract and the
  definition; the grid's code is in `src/grid/`, behind `load`
  (`createAgGridTableWidget(options)`, or `loadAgGridTable(options)` for a
  host that wraps the loading — the demo puts it through its request
  tracking).
- `@wirework/antd-widgets/table-kit` exports what of the antd tables is not
  antd's Table: the hooks (`useTableColumns`, `useRenderedRows`,
  `useMenuColumns`, `useCellSelection`, `useTableToolbar`,
  `useToolbarFilters`, `useRowActionEntries`, `useTableLoadingIndicator`,
  `useFillHeight`, `useCellTip`), the pure functions (`filterChoice`,
  `sliceRequest`, `rowWindow`, `rowPosition`, `clickedOn`, `statusOf`) and
  the components (`TableToolbar`, the three header boxes, `FilterControl`,
  `TableCell`, `CellMenu`, `CellTip`, `RowActionsCell`, `TableTheme`).
- A grid built on the kit says where a cell is the way the tables do:
  `data-at-row` / `data-at-column` on a body cell, `data-tip` /
  `data-head-tip` where a cut text has a tip. The kit's hooks read those,
  never a `td`.
- The bar, the column menu and the dropdowns are antd's: the package peers
  on `antd` and on `@wirework/antd-widgets`, and a host imports both
  stylesheets.

### The contract

- `grid-table` (`gridTableContract`, in the package): the ports and the
  events are `infinite-table`'s own objects; the settings are
  `infiniteTableSettings` plus `filtersMenu`.
- `filtersMenu` is a list of `{ name, params? }`, each name a filter the
  implementation knows — as a toolbar item's name is a tool. Standard:
  `values` (`{ id, label?, options }`), `text` (`{ id, label? }`), `dates`
  (`{ id, label?, time? }`), each the control the bar's filters use.
- A host's filter is a component registered by name
  (`createAgGridTableWidget({ filters })`), handed `{ params, choice, choose,
keepsPeriods }`: everything filtered by, the way to change ONE property's
  choice, and whether the table keeps periods (`filterBetween` is bound). It
  is given no `emit` and no store.
- The menu's filters are one choice with the headers and the bar: the same
  three ports, the same `filter-changed`. A page's reactions do not change.
- The button reads "Filters" with a count (`data-count`) of the menu's
  filters that are filtering. A filter is counted by the properties its
  `params` name: `properties`, or `id`. "Reset" in the menu clears those
  properties only; the toolbar's "Reset Filters" clears everything.

### The rows

- AG Grid runs on its CLIENT-SIDE row model and is given one record per row
  of the list: the store's rows where they are held, a BLANK record for
  every other place of a windowed list. Its scrollbar spans the whole list;
  it renders the rows around its view. A blank record is the grid's
  FULL-WIDTH row: one line across the grid saying that its row is on its way
  (`loadingText`, ADR-0007), in view however far the columns are scrolled
  sideways, 32 pixels tall like any row.
- Records keep their identity while the row behind them does (`gridRows`):
  a slice that moves by a batch changes a few hundred records of thousands.
- A cell's value is its row, so a cell is made again when anything of its
  row changed. Every row is 32 pixels tall — the grid is told —, which makes
  a row's place arithmetic. With `wrapCells` a row is as tall as its longest
  cell (the grid's `autoHeight`), and the rows in view are read from where
  the grid placed the ones it rendered (`rowsInView`).
- Where the list stands is read from the grid's API (`getVerticalPixelRange`,
  the `bodyScroll` event) and set through it (`ensureIndexVisible`) — never
  through the grid's DOM. `more`, `window` and `position-changed` are decided
  by the kit's functions over the same window of rows the antd list renders,
  so both lists ask the server at the same rows.
- The grid never sorts, filters or pages. A header's click and a filter's
  choice are events; the column definitions say `sortable: false`.

### Headers, cells, menus

- A column's header is a component of the widget's: the title, the mark of
  the order, the trigger of the column's filter opening the kit's box (a
  list of values, a search, a period). The boxes take antd Table's filter
  dropdown props; `useHeaderDropdown` makes those from the filter choice.
- What changes as the table is used — the selection, the choice, the order —
  reaches the grid's components by React context, not through the column
  definitions: a changed definition makes the grid build its cells again.
- The grid's own elements (a header cell) are given their name, order and
  pinned edge as attributes (`aria-label`, `aria-sort`, `data-pinned`).
- The cell selection, its menu (Copy, Copy with headers, Export as CSV) and
  Ctrl/Cmd+C are the kit's `useCellSelection` over the widget's own cell
  boxes. The column menu is the kit's; a pinned column is AG Grid's `pinned`.
- The four height modes are the infinite table's (ADR-0021). `max` is the
  header's and the rows' measured heights (the grid knows where its last row
  ends), the row count until they are measured; `fill` is measured by the
  kit; `fill-cell` is CSS.
- The keyboard: the grid's cells and header cells hold the focus. Enter or
  Space on a cell selects its row, Enter on a sortable header sorts, and Tab
  in a cell that holds a control is left to the browser, so the focus goes
  into the cell. Columns are not resized by drag: a width would be nobody's
  to keep.
- A standard menu filter whose params name no `id` shows what is wrong where
  its control would stand; a menu with no known filter is not offered.
- The filter row (`filterRow`) is the kit's `FilterControl` under the title,
  in a header 32 pixels taller. A long title wraps and the header grows (the
  grid's `autoHeaderHeight`) unless `oneLineHeaders` cuts it, with a tip.
- A header DRAGGED moves its column among its own (`lockPinned`): the order
  of the columns shown goes into the column state (`reorder` of the kit's
  `useMenuColumns`), so the column menu lists it, resets it and keeps it.
  Headers are dragged only while the table has the column menu — an order
  nobody could reset is not kept.
- A header's click sorts only when its target is in the header's own DOM,
  outside its filter: a click in a box the header opens bubbles to it
  through the portal, and stopping the event instead would deafen the
  document's listeners (Escape, a press outside).

### Not built

- The grid registers `AllCommunityModule`: the modules it uses are not
  picked one by one.
- Nothing else of the contract: every setting, port and event is built.

### How it is proven

Unit tests of the pure parts (`rows.ts`, `filter-choice.ts`, the contract),
the hooks that need no grid in jsdom (`hooks.test.ts`: the filter choice,
the filters menu, a standard filter, a header's box), stories that run in
the browser (`ag-grid-table.stories.tsx`: rows, a row selected, the three
header behaviours, the filters menu, `more`, and the two stories of the
tables' conformance set that do not speak of a `tr`), and the demo page's
scenarios (`ag-grid*.feature`, two in `performance.feature`). A sideways
scrollbar that TAKES ROOM (`max` then adds its thickness, `sidewaysBar`) is
shown in a second project of the suite, the same browser with scrollbars as
Windows has them: the scenarios tagged `@scrollbars`.

### For the owner to decide

1. Whether the antd tables get the filters menu too (ADR-0022 proposes a
   `place` per filter; this record's `filtersMenu` is a registry by name).

## 4. Options weighed

| Option                                                  | Verdict                                                                                                                                                                                                                  |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| A. A second implementation of `infinite-table`          | Refused for the contract alone: the filters menu is a setting the antd tables do not have, and a setting a widget ignores is a lie in its form.                                                                          |
| B. A contract of the package's own, reusing the table's | Chosen. `grid-table` is `infinite-table`'s ports, events and settings by reference plus `filtersMenu`; a page that moves from one to the other changes the widget's type and nothing else.                               |
| C. AG Grid's own filters, sorting and menus             | Refused. The community edition has no set filter, no context menu and no range selection; its text filter and its sort work on the rows in the browser, and the list is a slice of the server's.                         |
| D. AG Grid's infinite row model                         | Refused. The grid would hold the rows and ask for blocks itself: a second cache beside the store's slice, with the row a reaction patches (a favourite) in one and not the other, and the loader's batches to translate. |
| E. The client-side model with blank rows                | Chosen. The store stays the one holder of rows; the grid is given a record a place. A list of ten thousand is ten thousand small records, most of them the same objects from one update to the next.                     |
| F. Copy the antd tables' logic into the package         | Refused. Two cell selections and two column states drift apart; the kit is one export file over code that was already apart from antd's Table.                                                                           |
| G. The grid in everybody's bundle                       | Refused: a megabyte for pages that show no grid. Lazy, as ADR-0018 has it.                                                                                                                                               |

Trade-offs accepted:

- The package is not free of antd: the bar, the menus and the dropdowns are
  antd's. A host without antd would need them written again on the kit's
  hooks.
- The header boxes are driven through antd Table's dropdown props, which is
  antd's shape, not ours.
- The widget itself leans on the grid's DOM in three places: its stylesheet
  names the grid's classes (`.ag-cell`, `.ag-row-hover`), a click and a key
  find their row and cell by role (`[role='row']`, `[role='gridcell']`,
  `.ag-cell`), and the header's real height is read from the row its header
  cells stand in. Where the list STANDS is never read from the DOM.
- A record a place makes every change of the rows cost the whole list's
  length. Ten thousand rows are measured (`performance.feature`): within the
  bounds the antd list has.
- The scenarios find a row and the scroll box by AG Grid's class names
  (`e2e/support/ag-grid.ts`, the one place): a major version of the grid may
  rename them, as 36 did.
