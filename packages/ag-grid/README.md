# @wirework/ag-grid

A table widget for Wirework on [AG Grid](https://www.ag-grid.com), COMMUNITY
edition (MIT) — never `ag-grid-enterprise`. It is the infinite table of
`@wirework/antd-widgets` with its rows rendered by AG Grid, and one menu
more: "Filters". Peers: `react`, `react-dom`, `zod`, `antd`,
`@ant-design/icons`, `@wirework/schema`, `@wirework/react`,
`@wirework/widget-contracts` and `@wirework/antd-widgets` (the bar above the
table, the menus and the dropdowns are its own).

```ts
import { createAgGridTableWidget, gridTableContract } from "@wirework/ag-grid";
import "@wirework/antd-widgets/styles.css";
import "@wirework/ag-grid/styles.css";

contracts.register(gridTableContract); // kind "grid-table"
registry.register(
  createAgGridTableWidget({
    cells: { copy: CopyCell }, // the tables' own registries, by name
    toolbar: { export: ExportItem },
    rowActions: { archive: ArchiveAction },
    filters: { "failed-only": FailedOnlyFilter }, // filters of the FILTERS MENU
  }),
); // widget type "ag-grid-table"
```

The widget is LAZY: this entry holds the contract and the definition, AG
Grid's code is asked for by the pages that show the table. A host that wraps
the loading in something of its own (request tracking, a retry) takes
`loadAgGridTable(options)` and calls `implementContract` itself.

An application that keeps its own things as PIECES
(doc/ADR/0029-client-pages-in-pieces.md) passes `{ pieces }` instead of the
maps: the table takes what was made for the points it reads — the tables'
cells, toolbar items and row actions, and its own `table/menu-filters`
(`TABLE_MENU_FILTERS`), for which `defineTableMenuFilter({ name,
description, component })` makes a piece. `GRID_TABLE_KIND` is what a piece
for this table alone says in `widgets`.

## What it does

Everything the `infinite-table` contract says — the same hooks decide (the
table kit, `@wirework/antd-widgets/table-kit`):

- rows from the store, a windowed slice of a long list (`windowed`, `window`,
  `offset`, `total`, `hasMore`) or a list that appends (`more`), `fetchAhead`,
  the `position` port;
- filters in the column headers (a list of values, a search box, a period)
  and sorting on a header click — on the SERVER, by the `filter-changed` and
  `sort-changed` events; the grid never sorts or filters rows itself;
- the column menu (show, hide, reorder, pin left and right, Reset), kept in
  the store or in local storage;
- the bar: a title, the table's own filters, the toolbar's items;
- the cell selection with its menu — Copy, Copy with headers, Export as CSV —
  and Ctrl/Cmd+C: AG Grid's community edition has none of the three, they
  are the widget's own — and a link cell that says `"contextMenu":
"browser"` keeps the right click on its link for the browser's own menu
  (in AG Grid's enterprise edition that takes an empty `contextMenuItems`
  for the column, or Ctrl held with the right click);
- row actions (the standard `favorite`), `row-selected`, `link-clicked`,
  cells as text, tags, links and the host's renderers;
- `loadingIndicator`, and the four height modes: `max`, `fixed`, `fill`,
  `fill-cell`;
- the filter row (`filterRow`: a column's filter under its title), cells
  that wrap (`wrapCells`: a row is then as tall as its longest cell), headers
  that wrap or keep one line with a tip (`oneLineHeaders`).

A header is also DRAGGED to move its column: the new order goes into the
column menu's state, which lists it, resets it and keeps it across a reload
(only while the table has the column menu).

And the FILTERS MENU (`filtersMenu`, a list of `{ name, params? }`): filters
that are not a column's, behind a "Filters" button that says how many of
them are filtering. Standard: `values` (`{ id, label?, options }`), `text`
(`{ id, label? }`), `dates` (`{ id, label?, time? }`). A host's own filter is
a component handed `{ params, choice, choose, keepsPeriods }` — everything
filtered by, the way to change one property's choice, and whether the table
keeps periods at all (its `filterBetween` input is bound); `params.properties` (or
`params.id`) names what it filters by, for the count and for Reset.

Exports: `gridTableContract`, `menuFilterSchema`, `MENU_FILTERS`,
`createAgGridTableWidget`, `loadAgGridTable`, `agGridTable`,
`AG_GRID_TABLE_TYPE`, and the types `AgGridTableOptions`, `MenuFilterProps`,
`MenuFilterComponent`, `MenuFilters`, `MenuFilter`.
