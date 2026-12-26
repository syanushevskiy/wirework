# ADR-0007: Row window and shared header filters — the infinite table as a virtual list, the header filters on every table

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

The infinite table renders a WINDOW of rows twice its box's height — our own
pure `rowWindow` with spacer rows, not antd's `virtual` table. Header filters
and sorting are ONE hook both tables call. On top of these: a WINDOWED list
that holds a slice of the server's list, `list-position`, a list whose end
is not known (`hasMore`), the column menu, periods, the toolbar, a title and
bar filters, sideways scroll, cell copy and CSV. All built. Not built: a row
height per row.

## 2. Problem

**Goal.** A table stays fast and easy to use whether it has fifty rows
or fifty thousand. And both our tables — the one with pages and the one
that scrolls without end — give their users the same tools.

**Context.** Two problems.

1. **Speed.** The endless table added rows to the page as the user
   scrolled, and kept them all. After a few thousand rows the browser
   holds a few thousand table rows, and every filter or sort draws all
   of them again. The page gets slow.
2. **Unequal tables.** The endless table had filters and sorting in its
   column headers. The paged table had not: it could only be filtered
   through a separate filter bar. A page builder had to pick a table by
   its features, not by what suits the data.

Real lists are long and come from a server, so more needs followed. Do
not keep the whole list in memory. Show the user where in the list they
are, and let them jump. Cope with a server that does not say how many
rows there are. And give the table the extras people know from other
products: choosing columns, a toolbar, a title, filters of its own.

**Scope.**

- In: drawing only the rows in view; keeping only a part of a long list
  in memory; a "where am I" indicator; a list whose end is not known;
  filters and sorting in the headers of both tables; choosing, ordering
  and pinning columns; filtering by a range of dates; a toolbar; a title
  and the table's own filters; sideways scrolling; copying cells and
  exporting CSV.
- Not in: a copy of Ant Design's ProTable; a height set per row;
  resizing columns by dragging.

**Acceptance criteria.**

- A list of ten thousand rows scrolls smoothly, by the mouse wheel and
  by jumping. An automated test measures it.
- However long the list, the browser draws a screenful or two of rows
  and keeps a limited part of the list in memory.
- Filtering and sorting from a column header work the same in both
  tables. A filter chosen in a header also shows in the filter bar, and
  the other way round.
- The user sees where they are in the list and jumps to another place,
  even while the total is not known.
- The user shows, hides, reorders and pins columns, and the choice is
  still there after a reload.
- The user selects cells and pastes them into a spreadsheet, and exports
  the loaded rows as a CSV file.

## 3. Details

### The row window

`rowWindow({ scrollTop, boxHeight, rowHeight, count })` → `{ start, end,
above, below }` is a PURE function in `row-window.ts`. The window is twice
the box's height, measured in box heights, not rows.

```
visible = max(1, ceil(boxHeight / rowHeight))        rows that fit the box
first   = floor(scrollTop / rowHeight)               the row at the top
start   = max(0, first - floor(visible / 2))         half a box above
end     = min(count, start + 2 * visible)            twice the box in all
start   = max(0, end - 2 * visible)                  the end fills backwards
above   = start * rowHeight,  below = (count - end) * rowHeight
```

- `useRowWindow(scrollRef, count, height)` only measures and listens. It
  starts from the `height` setting and antd's small row height as a guess,
  then measures the box's `clientHeight` and the rendered rows' average
  height after every render. It listens to the box's `scroll` and a
  `ResizeObserver`.
- A window STAYS while it serves (`windowServes`: the rows in view are
  inside it with a row to spare). When it is made again it keeps its spare
  rows AHEAD of the view (`heading`): one row behind when going down, the
  mirror going up, half a box above when the way is not known (a jump). So
  the table renders about once per box of scrolling, not once per row.
- The table renders `rows.slice(start, end)` and two spacer rows through
  antd's `components.body.wrapper`. The end line stays AFTER the bottom
  spacer, so `more` fires when the end comes into view. The scroll box is
  focusable and scrolls by keyboard.
- The widget says how many rows it holds as `data-held`; the DOM holds
  fewer.

### The header filters

- `tableHeaderPorts` (`filterIn`, `filterLike`, `filterBetween`, `orderBy`)
  and `tableHeaderEvents` (`filter-changed`, `sort-changed`) are declared
  once in `table.ts` and spread into BOTH contracts.
- `headerFilters` is a SETTING on both kinds: `false` by default for
  `table`, `true` for `infinite-table`. It is not deduced from the bound
  ports, and there is no new widget kind.
- `useTableHeaders(store, emit, paths, ports, columns, cells, offered)`
  returns the antd columns — with filter and sorter props when offered — and
  antd's `onChange`, which emits the whole choice in the request's own
  groups. `useTable` and `useInfiniteTable` both call it.
- A header speaks only for the columns it shows a filter of. The choice
  starts from what is chosen and replaces only those columns' entries, so a
  filter on a hidden column, a filter bar's own filter or a `date-range`
  widget on the same path is kept.
- A column's filter has a kind: `values`, `text` (a search icon) or `dates`.
- Where a bar and a header filter the same property, both are CONTROLLED
  from the one `filterIn`: one choice, shown in both.

### A column's values are a Select that filters as it is picked

A `values` filter opens `HeaderValues` (`useHeaderValues`): a Select in
`multiple` mode — `allowClear`, searched by label, no tag limit in a box
16 rem wide so the chosen values wrap — over Reset and Done.

- EVERY PICK FILTERS AT ONCE: each pick, each removed tag and the clear
  button emit `filter-changed` with the box left open — one request each on
  a page that loads on it.
- Reset filters by nothing and leaves the box open. Done only closes it.
- The box is `data-testid="header-values"`, a group named "Values of
  <title>", with `data-options` and `data-values`.
- The filter row's control for values is a Select of one line of tags.
- THE CLEAR BUTTON STANDS BESIDE THE ARROW, never in its place. antd
  draws the two on one spot and swaps them under the pointer; a list of
  several values stays open after a pick, so a hand going for the arrow to
  close it found the clear button there and emptied the filter. The
  widgets' stylesheet puts the button back in the line — after what is
  chosen, before whatever stands at the select's end, so nothing is
  counted in pixels and a status icon cannot come to lie over it —, keeps
  the arrow in view and gives the button a press area larger than its
  12 px. It is every select of the widgets (`.ww-select`). In the filter
  row a column's width does not hold a value, the button and the arrow:
  there the button stands alone while something is chosen, always in
  view. Weighed and left: an opaque button over the arrow (antd 5's way —
  still one spot for two controls), and no clear button at all (Reset
  under the list does the same, but the bar's and the menu's filters have
  no Reset of their own).

### A date column is filtered by a period

- `{ kind: "dates" }`: the header shows a CALENDAR icon; the dropdown
  (`HeaderPeriod`) holds two fields, "Start date" and "End date", with
  Filter and Reset. Either end may stay open.
- The period is `{ <property>: [from, to] }` ("" = an open end) at the
  `filterBetween` port. It travels in `filter-changed` beside `filterIn` and
  `filterLike`; a page stores it like the other two
  (`{ set: "<into>.filterBetween", from: "filterBetween" }`) and the
  table-view loader sends `<into>.filterBetween`.
- EACH END IS A DATE AND A TIME by default: shown and typed as
  `YYYY-MM-DD HH:mm`, kept as ISO with the offset
  (`2026-11-03T23:59:00+01:00`). An end is typed WHOLE; a day alone is not
  taken. The end is the moment shown, so "to 2026-10-10 00:00" does not
  include that day's rows.
- `time: false` gives whole days kept as `YYYY-MM-DD`: on a column's
  `filter`, on a bar filter, and with the table-view loader as the page's
  `filters.<id>: { "time": false }`.
- The two shapes may meet in one `filterBetween` (a `date-range` widget
  writes days). What either means is the server's to decide.
- BY DEFAULT the table-view loader gives the filter to every column whose
  server `type` is a date (`date…` or `timestamp…`, `isDateType`).
  `isFilterable: false`, `enableFilter: false` and the page's
  `filters: { <id>: false }` drop it; the page's own `values` make it a
  list. The server's `filterValues` do not: a list of every timestamp is no
  filter.
- A period needs somewhere to live: while `filterBetween` is NOT bound, a
  date column has no filter in its header or in the filter row.
- The filter row shows the same two fields side by side (a group named
  "Filter <title>"); each applies as it is picked. In the header the Filter
  button applies.
- For a host's server: a date column that keeps the default sends moments,
  not days. No stored document changes shape, so there is no migration.

Proven by `table-periods.feature` and the `HeaderPeriod` story.

### A slice of the list, and where the list stands

**A windowed list** — `windowed: true` on `infinite-table`. The store holds
a SLICE, the DOM a window of it, the scrollbar spans the whole list.

- The rows at the `rows` port begin `offset` rows into the list (an optional
  port; the loader writes `<into>.offset` with every answer that replaces
  the rows). The row window runs over `total` rows; `sliceWindow` (pure)
  picks the slice's rows that fall into it, blank space stands in for the
  rest.
- The widget emits `window` with `{ offset, edge }` AHEAD OF TIME
  (`sliceRequest`, pure). `more` is never emitted.
  - `after` — the window passed three quarters of the rows held and the list
    goes on. Offset: where the next batch begins.
  - `before` — the window is within the first quarter and rows lie before
    the slice. Offset: the first row held.
  - `around` — the window is not wholly inside the slice (a jump, a scroll
    faster than the server). Offset: the first row wanted.
- It asks only when nothing is loading and the page has bound its reactions;
  once per set of rows and place; never for the slice already held, and not
  twice in a row for a slice around the same row. A slice that failed to
  load is not asked for again until the view moves. Nothing is fetched ahead
  for rows the list only passes on its way to a position it was told.
- Fewer rows held than six windows (`AHEAD_WINDOWS`) never fetch ahead: both
  marks would be passed at once and the list would fetch for ever. Such a
  list waits until its window leaves the rows held.
- A list that goes on asks for the batch `after` whenever its window reaches
  the last row KNOWN, before any rule about fetching ahead.

**The loader.** The reaction stores the whole payload —
`{ set: "<into>.wanted" }` — and calls `table-view/load` with `window: true`
(`slicePlan`, `joinedSlice`):

- `after` asks for `pageSize` rows from the offset and APPENDS them;
  `before` asks for the batch that ends at the first row held and puts it in
  front; `around` asks for the slice with the wanted row in its middle (the
  last full slice near the end) and REPLACES the rows.
- A batch asked for at an edge the slice no longer has is a slice of its
  own. A bare number at `wanted` is "the slice that begins there".
- At most THREE batches are kept (`KEEP_BATCHES`): a fourth joining drops
  the farthest, and `<into>.offset` moves. With two, the row that asked for
  the next batch would stand in the first quarter of the trimmed slice and
  ask for the dropped one back, for ever.
- A batch that JOINS does not raise `<into>.loading` (no spinner over rows
  in view); a slice that replaces does.

**The page says when: `fetchAhead`** — a setting of the infinite table, a
number of ROWS, 0 by default (the rules above).

- Windowed: the batch after is asked for once no more than that many rows
  held are left beyond the rows rendered; the batch before the same way
  towards the start.
- The page's mark is asked for ON THE WAY THERE only: `after` while the list
  last moved down (or has not moved), `before` while it last moved up. The
  way is read from the box's scroll position (`headingOf`, pure), never from
  the row window; a box that did not move keeps its heading.
- A batch no larger than the mark and the rows rendered together is not
  fetched ahead. So the mark belongs well under the batch size.
- Not windowed: `more` goes out once the end of the list is no more than
  that many rows under the box (the observer's `rootMargin`).

**Where the list stands** — the optional `position` port: the first row in
view, 0-based in the whole list.

- Bound, the widget emits `position-changed` `{ position, visible }` a frame
  after a scroll (written back by default). Unbound, nothing is emitted.
- The port is LISTENED to (`store.subscribe`), not read as state: only a
  position written by something else scrolls the box, and the table's own
  position renders nothing.
- A position told before the rows were measured is kept: the box is put at
  the same ROW again once the row height is known, until the user scrolls.

**`list-position`** — a standard contract, the pagination's sibling for a
list that scrolls.

- In: `position`, `total`, optional `visible` and `hasMore`. Out: `changed`
  `{ position }` when the scale is let go, written back by default.
- It shows "401–425 of 2 000", a percent (how far the LAST row in view is
  into the list — `listPercent`, one rule for every implementation) and a
  scale over the positions 0 … total − visible.
- While the handle is dragged the words follow it and the list does not: a
  windowed list is asked for one place, not for every one passed.
- It knows no list. Bound to the same paths as a table's `position` and
  `total`, the two follow each other.
- As pages (`mode: "pages"`), HOW LONG A PAGE IS MAY CHANGE WHILE THE PAGE
  IS OPEN: the optional `pageSize` PORT — a store path holding the rows a
  page — wins over the `pageSize` setting, as a port wins over a setting
  everywhere. It is the page's to configure: bound to the path the list
  writes its rows in view to (the `visible` port's), a page is exactly what
  is in view — fourteen rows in view, pages of fourteen; Next shows the rows
  after the last one seen, and a taller window makes the pages longer —;
  bound to a path a select of the page writes, the user chooses; not bound,
  the setting says. The list does not move when the size changes: the pages
  are counted anew around where it stands. A value that is no whole number
  from 1 (nothing measured yet) leaves the setting in charge. `data-page-size`
  says the size in use. The demo's Infinite List page binds it to
  `infinite-list.visible`; the AG Grid page keeps pages of two hundred. The
  `PagesOfTheRowsInView` story and `list-position.feature`.

Proven by `list-position.feature`, `table-height.feature`,
`row-window.test.ts`, `table-view.test.ts` and the `Windowed`, `FetchAhead`
and `FetchAheadWindowed` stories.

**Rows on their way say so.** A windowed list can be sent where its slice
does not reach — a jump along the scale, a page chosen, a scroll faster than
the batches come. Those places of the window were blank space; they are now
ROWS that say their row is loading: the setting `loadingText` (text,
"Loading…" by default; both infinite tables) is shown in a row of its own in
place of every row of the window the list does not hold
(`data-testid="table-loading-row"`), exactly as tall as a row, so nothing
moves when the rows arrive. Which places those are is arithmetic beside
`sliceWindow` (`loadingPlaces`: how many before the rows rendered, how many
after, and the blank space left around all of it — the same height in all).
The antd list renders them in its table body between the blank space and the
rows, hidden from a screen reader as the blank space is — the line under the
rows is what speaks —, and antd's "No rows" row does not stand among them.
The same text is the line under the rows while the first answer is awaited
(`loadingIndicator: "first"`). The text says a row is NOT HELD YET, which is not the same as a fetch being
on: a batch fetched ahead does not raise the table's `loading`, so the places
cannot be tied to it — and after a request that failed they read the text
until the rows are asked for again; the page's error line is what says so. An
empty text gives the blank places back. A
list that appends has no such places: it holds every row above its end.
Proven by the `LoadingRows` and `LoadingRowsBlank` stories of both tables
and two scenarios each in `list-position.feature` and `ag-grid-list.feature`.

### A list whose end is not known yet

`total` is the rows KNOWN to exist; the optional boolean port `hasMore`
(on `infinite-table` and `list-position`, default false) says the list GOES
ON past it. False or unbound, `total` is the whole list.

- The user is never told a number that is not true: "401–425 of 800+", and
  NO percent while the end is unknown.
- `hasMore` is the server's knowledge, so the LOADER writes it. No widget
  deduces it.
- The view declaration says whether to count: `countRows: false` sends the
  request's `totalRecords: false`. A server that sends no `totalRecords`
  anyway gets the same treatment.

**The loader**, when the answer carries no `totalRecords`:

- `<into>.total` is the HIGH-WATER MARK: `offset + rows.length` of this
  answer, or the mark already there if larger. It does not shrink when a
  windowed list drops far batches.
- `<into>.hasMore` is `true` while the last batch at the END of what is
  known came back full (`rows.length === limit`), `false` once one comes
  back short or empty: the end is found and `total` is exact. A full last
  batch is found out by the empty one after it.
- The loader remembers, per store and view, the FILTERS the list is being
  learned under. Other filters are another list and start the mark over; the
  same filters keep the mark and a found end, whatever the load. A plain
  load (the first one, a refresh) starts over. A sort does not.
- Once the end is found it stays found under those filters: a later full
  batch from the middle does not turn `hasMore` on again.
- With `totalRecords` in the answer, `hasMore: false` is written only where
  the store already holds a `hasMore`.

**`infinite-table`:**

- Not windowed: `more` is emitted while `held < total || hasMore`. The
  status line reads "200 rows, more to load".
- Windowed: the scrollbar spans the rows known and grows as batches arrive;
  `sliceRequest` asks `after` while `end < total || hasMore`. The status
  line reads "800+ rows", then "2000 rows" once the end is found.
- `position-changed` is unchanged: a position is a row number.

**`list-position`:**

- The scale runs over the rows known, so the handle moves by itself when
  more become known. While the handle is held down the scale keeps its
  length: a drag in progress is not yanked.
- No percent (`showPercent` is ignored until the end is found). The
  slider's `aria-valuetext` and tooltip say "row 401 of at least 800".
- Letting the handle go at the scale's end writes the last known position;
  the list scrolls there, asks for the next batch, the scale grows —
  "scroll ahead". No new event.

Both widgets say `data-total` and `data-open`. Not changed: `pagination` (a
paged table without a count needs "next" without page numbers — another
story). The plain list's `more` with `hasMore` has unit coverage only.
Proven by `list-position.feature` and the `EndUnknown` stories.

### The column menu

`columnMenu` is a setting of both tables, ON by default. Built on plain
antd, not ProTable.

- A button above the table — a settings icon with the word "Columns", its
  accessible name — opens a popover: a line per column with a checkbox
  (shown or hidden), a drag to reorder (antd's Tree), THREE DOTS at its end,
  a "Columns" checkbox for all of them, and Reset.
- The COLUMN STATE is `{ order, hidden, pinned? }`, by property. Empty is
  "as configured", the one shape Reset writes. `pinned` is
  `{ <property>: "left" | "right" }`, ABSENT while nothing is pinned, so a
  state kept without it parses and compares the same (additive, ADR-0017).
  A column the state does not name stands after the ones it does; a property
  the table lost is skipped.
- WHERE IT LIVES: with the `columnState` port bound, the store —
  `columns-changed` writes it back by default. Unbound, local storage under
  `columnStateKey`, or `wirework:columns:<rows path>` when that is empty.
  Local storage is read on mount and written on every change; a state that
  changes nothing removes the key; a browser that refuses storage keeps the
  state for the visit.
- With the menu off, what local storage holds is NOT applied: nobody could
  bring a hidden column back.
- A REQUIRED column is a fact of the COLUMN (`required: true`; with the
  table-view loader the page's `columns.<id>.required`). The menu lists it
  checked and locked with a TAG "Always" holding a lock icon. "Columns"
  hides every column but the required ones, and `shownColumns` shows it
  whatever the state says. It is moved and pinned like any other.
- A PINNED column is antd's `fixed` column and STANDS at its edge: pinned
  left first, pinned right last, each group in the state's order.
  `orderedColumns` does it once, so the table, the menu, the cell selection
  and the export agree.
- THE THREE DOTS at the end of a line say what they are in a TIP while the
  pointer is over them — "More actions", or the table's `moreActionsText`
  setting — and open the column's actions AT A PRESS: "Pin left" and "Pin
  right" for a column that is not pinned; "Unpin" and the pin to the OTHER
  edge for a pinned one. A second press closes the actions, and so does a
  press anywhere outside them — elsewhere in the list of columns, which
  stays, or on the page behind —, a choice and Escape. The pointer resting
  on the dots opens nothing. While the actions are open the tip is not
  drawn over them. One component and one hook for every three dots of the
  tables, `MoreMenu` and `useMoreMenu` — a row's `menu` action (ADR-0031)
  is the other; the package exports the component for a host's own.
- The list is in SECTIONS under captions: "PINNED LEFT", "COLUMNS", "PINNED
  RIGHT". COLUMNS is always there, the pinned ones only while they hold a
  column. A caption cannot be dragged; a drop UNDER it is the head of its
  section, a drop above it is no place. A column DRAGGED beside a pinned one
  is pinned with it, one dragged out is let go (`droppedColumn`).

Pure functions in `column-state.ts`, the hook `useColumnState`, the
render-only `ColumnMenu`. Proven by `column-state.test.ts`,
`table-columns.feature` and the stories `ColumnMenu`, `ColumnStateKept`,
`ColumnStateInTheStore`, `RequiredAndPinnedColumns`.

### A header is dragged

The order is also changed WHERE THE COLUMNS STAND: a column's header is
dragged past another — no menu opened. Both antd tables do it (the grid
table does it with AG Grid's own drag, ADR-0024); there is no setting.

- THE COLUMNS SWAP WHILE THE HEADER IS HELD, not when it is let go. Once
  the pointer is a little way into another column's header, the dragged
  column takes that column's side of it, at once; a drag across several
  columns passes them one by one. Letting go only ends the drag: the
  columns stay as they stand. The header in hand is marked
  (`data-dragging`: tinted, a line under it) wherever its column stands
  meanwhile.
- BY WHERE THE POINTER IS ACROSS THE TABLE, whatever is under it: the
  header of a column, a row of it, the room two sliding columns leave
  between them. A hand does not keep to the header's line, so the column
  the pointer is level with is found among the headers as they are drawn
  (a pinned one lies over the ones scrolled under it: it is the one
  meant). Outside the table nothing is passed.
- EARLY, BY THE SIDE THE COLUMN COMES FROM (`passesColumn`): a column is
  passed once the pointer is 15% of its header's width into it from the
  near edge (`SWAP_AT`) — dragged to the right, 15% in from that header's
  left; dragged to the left, 15% in from its right. The header is the
  header AS IT IS DRAWN, a sliding one where the eye sees it.
- THE COLUMN JUST PASSED IS NOT PASSED BACK until the pointer comes back
  behind where the two swapped (`SWAP_SLACK`, 6 px). With a swap this
  early the pointer is often deep in the passed column's header at once —
  a narrow column past a wide one, and any two while they still slide —,
  and without the rule the two would swap back and forth under a hand that
  holds still. Only the column passed last is held back, and only the way
  back.
- THEY SLIDE TO THEIR PLACES: the column that stood on the left moves to
  the right and the one from the right to the left, in 180 ms — the header
  and every cell of the column the table renders, as one. Where every
  column stands is remembered before the order changes, and after it each
  column that stands elsewhere is drawn where it stood and let go (the Web
  Animations API, one animation a cell; `column-slide.ts`). A slide that
  begins before the last one ended goes on from where the column is drawn.
  A system asked for less motion gets the columns in their places at once.
- THE ORDER WHILE DRAGGED IS THE DRAG'S OWN: the table shows it, nothing
  is kept and nothing is said. LET GO — anywhere on the page, which takes
  the drop whole: it answers the pointer as it comes over anything
  (`dragenter`) and for as long as it stays (`dragover`); answering only
  the second lost a header let go the instant the pointer was over
  something new, which under sliding columns is often — it becomes the
  column state's through `reorder`: the
  menu lists it, Reset undoes it, a reload keeps it, and `columns-changed`
  says it ONCE, however many columns the drag passed. A hidden column
  keeps its place among the others (`movedOrder`). GIVEN UP — Escape, or
  let go outside the window: a drag that ends with no drop — the columns
  slide back where they stood and nothing is kept. So is a drag the
  columns CHANGED under (another answer of the server, another writer of
  the column state): its order names columns that are no longer the
  table's, and has no say — neither shown nor kept.
- A COLUMN'S CELLS ARE MOVED, NOT MADE ANEW: an antd column's key stays
  with the column when the order changes (`columnKeys`: its property,
  counted among the columns of the same property), where it was the
  column's place. So the header in hand stays the element the browser is
  dragging — a drag whose source left the page never ends —, and the cells
  that slide are the cells that were there.
- AMONG ITS OWN: a pinned column moves among the ones pinned to its edge,
  the others among themselves. A pinned column stands at its edge whatever
  the order: a column dragged towards it passes the others on its way and
  STOPS beside it — it does not pass it, and is not pinned. Pinning is the
  menu's.
- ONLY WITH THE COLUMN MENU: an order nobody could reset is not kept, so a
  table with `columnMenu: false` has no header that drags (as the grid).
  And only while every shown column has a property of its own: the order
  is kept by property, and two columns of one property cannot be told
  apart in it — such a table's headers are not dragged.
- NEVER FROM A CONTROL: a press that began in the header's own field or
  button — the filter row's control, the filter icon — is that control's:
  text is selected, a dropdown opens, nothing is dragged. And only the
  header's OWN drag counts: one that began in what the header opened
  elsewhere on the page (text dragged in its filter's box) reaches the
  header through React and is left alone.
- A drag is no click: the column it began on is not sorted.
- Dragged back to where the columns are configured, the order is EMPTY
  again — nothing is kept, nothing is left for Reset (`reorder` keeps the
  rule `movedColumn` has).
- It is the browser's own drag and drop on the header cell (`draggable`),
  so no library was added. What the drag carries is a type of its own
  (`application/x-wirework-column`) and nothing as plain text: let go over
  a text field, a header types nothing into it. The drag is heard ON THE
  PAGE, not on the header: listeners set at its start — where the pointer
  is, the drop, the end —, first on the page to hear (what is under the
  pointer may keep an event to itself: a line of an open menu does), and
  taken away at the drag's end or when the table goes.
- The slide is for ONE change: what was remembered is slid from only when
  the order it was remembered for is the one that comes; an order that
  comes instead is not slid to from places no longer true. Where the page
  cannot animate (a test's page that draws nothing) nothing slides and
  nothing fails.
- IT IS THE POINTER'S — and so is the menu's own reordering, a drag of its
  lines: the order of the columns cannot be changed by the keyboard alone,
  in either place (see "Not built"). What a header loses for it: its title
  is no longer selected as text with the mouse.

The pure `draggedOrder`, `passesColumn` and `columnKeys` in
`column-state.ts`; the hook
`useHeaderDrag` (`useMenuHeaderDrag` for both tables), which gives the
columns in the order they stand now and what a header cell carries;
`column-slide.ts` with its hook `useColumnSlide`; the attributes spread by
`useTableHeaders` on each header cell (`data-head-property` among them: a
column is found whole by its property); one rule in `styles.css`. Proven
by `column-state.test.ts` (the swap point and the way back, both ways),
five scenarios of `table-columns.feature` — the suite's drags of the
pointer, which the browser is told of step by step: moved, kept and reset;
swapped while held, kept when let go with ONE `columns-changed` for a
drag past several columns (the log is counted), put back by Escape after
a drag to the left and after one to the right; among the pinned and never
across; not from a field; not without the menu — and the stories
`DragAHeader` (the swap before the header is let go, the two slides in
opposite directions, the header staying the element it was, a pointer
among the rows, the page taking the drop), `DragAHeaderPastAWideColumn`
(a narrow column past a wide one under a pointer that holds still and one
that trembles; the bound store written once) and `DragAHeaderAmongItsOwn`.

### The toolbar, its items registered by name

`toolbar` is a setting of both tables, EMPTY by default: a list of
`{ name, params? }` shown in that order above the table, before the column
menu's button (`TableToolbar`, a `role="toolbar"` named "Table tools").

- An item is a COMPONENT REGISTERED BY NAME, as a custom cell's renderer is:
  `createAntdTable({ toolbar })`, `createAntdInfiniteTable({ toolbar })` or
  `createAntdWidgets({ tableToolbar })`.
- It is handed `TableToolbarItemProps`: `params`, `loading`, `filtered`,
  `refresh()`, `resetFilters()`. No store and no emit — every effect is an
  event of the table and a reaction of the page.
- Two are STANDARD (`STANDARD_TOOLBAR`). `reset-filters` emits
  `filter-changed` with nothing chosen and is disabled while nothing is
  filtered by, whoever wrote the choice. `refresh` ("Reload") emits the
  table's `refresh` event and spins while the rows load; the page's reaction
  asks for the rows (`{ call: "table-view/load", with: { into } }`).
- The host's items are laid OVER the standard ones by name: one registered
  as `refresh` replaces it on every table. A name nothing is registered
  under is left out, with one console warning.
- A toolbar item is not a widget: no template, no ports, no cell of its own.
- The list is empty by default because `refresh` does nothing without a
  reaction, and a button that does nothing is worse than none.

Proven by `table-toolbar.feature` and the stories `Toolbar`, `NoToolbar`,
`CustomToolbarItems`.

### A title and the table's own filters

Two settings on both tables, empty by default:

- `title` — text at the LEFT of the bar above the table (a heading).
- `filters` — `[{ id, label?, kind?, options? }]`: `id` is the row property
  filtered by — it may be one no column shows —, `kind` is `values` (the
  default, with `options`), `text` or `dates`. The shape is the filter bar's
  definition plus a kind. The optional `filters` PORT holds the same list in
  the store and wins over the setting, as the `columns` port does.

The filters stand at the bar's right, before the tools; `toolbarAlign:
"left"` (a setting of both tables, `right` by default) puts the filters and
the tools straight after the title instead (`data-align` on the bar; the
`ToolbarAtTheLeft` story). They are NOT a
second state: they read `filterIn` / `filterLike` / `filterBetween` and emit
`filter-changed` with the whole choice, as a header does. So a bar filter, a
header on the same property and "Reset Filters" show one choice. A `dates`
filter is offered only while `filterBetween` is bound. Values and periods
filter at once; a text on Enter or on leaving the field. When the bar has no
room the filters wrap onto a second line (ADR-0022 proposes a button).

Built as `use-toolbar-filters.ts` and `FilterControl` (shared with the
filter row) in `table-toolbar.tsx`. Proven by `table-bar.feature` and the
`TitleAndFilters` story.

### Sideways scroll from the columns' widths

- A column's WIDTH in pixels is its own `width` (an optional field; with the
  table-view loader the page's `columns.<id>.width`), else 88 for an ID
  column, else 110 (`COLUMN_WIDTH`, `columnWidth`).
- An ID column (`isIdColumn`) is the rows' key (`rowKey`) or a property
  named like an identity: `id`, `run.id`, `user_id`, `ownerId`.
- The least width the table needs is the SUM over the columns it shows
  (`tableWidth`). Both tables hand it to antd as `scroll.x`: in a narrower
  box the table scrolls sideways, in a wider one it fills the box and the
  columns share what is left. The widget says the sum as `data-min-width`.
- The rule is pure and lives in the contracts package, so another
  implementation of the `table` contract scrolls at the same width.

Proven by `table-width.test.ts`, `table-width.feature` and the stories
`SidewaysScroll`, `FillsAWiderBox`, `ColumnWidths`.

### Cells are selected and copied

On both tables, behind `cellSelection` (ON by default).

- **The range is numbers:** `{ anchor, focus }`, rows counted through the
  WHOLE list (a windowed list's `offset` added), columns through the ones
  shown. Rows leaving the DOM take nothing with them. `cell-range.ts` is the
  arithmetic, pure: `rectOf`, `edgesOf`, `withinColumns` (a hidden column
  cuts the rectangle), `copyValue`, `rangeText`, `csvText`, `exportFile`.
- **One handler on the root** (`use-cell-selection.ts`). Every body cell
  says where it is (`data-at-row`, `data-at-column`). A press selects a
  cell, a drag a rectangle, Shift+click reaches from where the selection
  started, a press within ten pixels of the last cell's bottom-right corner
  drags that corner. A link or a button inside a cell keeps its press. A row
  click still emits `row-selected`.
- **What shows:** `data-selected` on a selected cell, `data-edge` for the
  sides of the rectangle it lies on, `data-anchor` on the first cell,
  `data-handle` on the last (the small square). The root says the rectangle
  as `data-selected="1-2/2-5"` (rowStart-columnStart/rowEnd-columnEnd, from
  1). Body text is not selectable by the browser while the setting is on.
- **The menu** (`cell-menu.tsx`): a right click on a body cell opens Copy,
  Copy with headers and Export as CSV at the pointer, hung on a one-pixel
  mark portalled to the body. A right click outside the selection selects
  that cell first. The menu uses the click trigger, so a scroll of the
  window does not close it. Closing gives the focus back to the row.
- **A link may keep its right click for the browser.** A link cell that
  says `contextMenu: "browser"` (`{ "kind": "link", "to": "…",
"contextMenu": "browser" }`; `"table"`, or nothing, is the table's menu)
  leaves a right click ON ITS LINK alone: the handler returns before it
  prevents, selects or opens anything, so the browser's own menu opens —
  "Open link in new tab", "Copy link address". The link says it as
  `data-menu`, which is all the handler reads (`BROWSERS_LINK`), so it
  holds on both antd tables and the grid. The cell's room BESIDE the link
  is the table's as every cell's — Copy and the export stay in reach from
  that column. The menu key and a long touch follow the same event. The
  demo's Name column says it on the Infinite List and AG Grid pages; `#`
  does not.
- **Copy** writes a line per row, cells tab-separated (a tab or line break
  inside a value becomes a space), titles first for "Copy with headers", and
  emits `cells-copied` `{ text, rows, columns, headers }`. Ctrl/Cmd+C copies
  too; Escape lets go. The text comes from the DATA (`cellText`): a tag is
  its text, a link cell its WHOLE address (`cellHref`), a link that leads
  nowhere its text.
- **Export as CSV** saves EVERY row the table HOLDS — not the selection, not
  rows only the server has — in the columns shown, titles first, RFC 4180
  quoting, a UTF-8 mark first. The file is `<exportName>.csv`, or a name
  made from the rows path (`infinite-list.data` →
  `infinite-list-data.csv`). It emits `rows-exported`
  `{ file, rows, columns }`.
- **The browser's part** is `browser-io.ts`: the async clipboard, the old
  `execCommand` way where it is absent, the file through a Blob link.

Limits: a windowed list copies only the rows it holds. Dragging does not
scroll the list. No arrow keys, no several rectangles, no fill. The export
does not guard against a spreadsheet reading a value that begins with `=` as
a formula (ADR-0019).

Proven by `cell-range.test.ts`, `table-cell.test.ts`, `table-copy.feature`,
`ag-grid-copy.feature` and the stories `CellSelection`, `CellSelectionOff`,
`LinkWithTheBrowsersMenu`.

### A row that is its link, and cells that wait for a key

Two settings of every table kind, both off as a table comes. They say
whose a press on a row is.

- **`rowLink`** — the property of a column whose cell is a link
  (`"rowLink": "name"`). The whole ROW is then that link: a plain click
  anywhere on it — on a cell that holds no link too — and Enter or Space on
  it emit `row-selected` and, after it, `link-clicked` with that column's
  address for the row (`{ href, key, property, row }`: what a click on the
  link itself says, so the same `nav/follow` reaction answers). The address
  is made as the cell makes it (`cellHref`), from the columns the table
  KNOWS — a column the user hid in the column menu still says where its
  rows lead. A click with a key held, or with another button, follows
  nothing: only a plain click follows a link. A row whose address lacks a
  value leads nowhere and is only selected. A `rowLink` that names no link
  column is said once in the console (columns arrive at runtime; no boot
  check saw them) and the rows then only select. The widget says
  `data-row-link`, and the pointer over a row is a link's.
- **`cellSelectionKey: "modifier"`** — a press selects cells only WITH A
  KEY HELD: Command on macOS, Ctrl or the Windows key elsewhere (`metaKey`
  or `ctrlKey`); Shift reaches from the selection's first cell as it always
  did. A press with such a key is the CELLS' alone — no `row-selected`, no
  link —, and a plain one is the ROW's alone: it selects no cell and lets
  go of none. The right-click menu, Ctrl/Cmd+C and Escape are as ever. With
  `"none"` (the default) every press is both, as it was. With
  `cellSelection` off there are no cells to select and every press is the
  row's. The widget says `data-cell-selection-key`.
- **Together** they are a table of links: a click opens the row's page, a
  click with the key held selects cells to copy. `rowLink` ALONE still
  works — a plain click then selects the cell and follows the row —, which
  is why the two are two settings.
- A link INSIDE a cell keeps its own press either way: a plain click on it
  is that link's `link-clicked`, a click with a key held the browser's (a
  new tab) — never the cells'.

One decision for the three table kinds, pure, in `row-click.ts`
(`rowRulesOf`, `pressSelectsCells`, `clickIsTheRows`, `rowAddress`);
`useRowRules`, `rowClicked` and `rowEntered` of `use-table-rows.ts` apply
it, the table kit exports them and the grid calls the same. Proven by
`row-click.test.ts`, the stories `RowIsItsLink` and `RowLinkAlone`, and
`table-cells.feature` and `ag-grid-copy.feature`. No demo page sets
either: a scenario turns them on in the State panel.

### Packages

- `@wirework/widget-contracts`: the header ports and events,
  `searchValuesSchema`, `columnOrderSchema`, the table settings and the
  width rule in `table.ts`; `infinite-table.ts` spreads them;
  `list-position`.
- `@wirework/antd-widgets`: `row-window.ts`, `column-state.ts`,
  `cell-range.ts` (pure); the hooks `use-row-window`, `use-table-headers`,
  `useColumnState`, `use-cell-selection`, `use-toolbar-filters`; both table
  components.
- `@wirework/table-view`: `table-view/load` with `window`, `countRows`, the
  mark and `hasMore`.

The window and the headers themselves are proven by
`infinite-table.feature`, `table-view.feature`, `row-window.test.ts` and
the `Window` and `HeaderFilters` stories.

### Not built

- A row height per row (measured and remembered) for lists whose rows wrap.
- A pin a PAGE configures.
- The bar's filters behind a button, and a count of active filters
  (ADR-0022).
- THE ORDER OF THE COLUMNS BY THE KEYBOARD. Both ways to reorder — a
  header dragged, a line of the menu dragged — need a pointer, and a drag
  at that. "Move left" and "Move right" among a column's actions (the
  three dots of its line, beside Pin) would give a keyboard's and a
  single press's way to both.

## 4. Options weighed

### The window and the headers

| Option                                              | Verdict                                                                                                                                                                           |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| antd's `virtual` Table                              | Dropped. It owns the scroll box, so the sticky header, the end line and the `more` observer would be rewritten around it; it needs fixed widths; its overscan is not ours to set. |
| A window of our own over the existing table         | Chosen. About forty lines of arithmetic and two spacer rows; no transforms. The row height has to be measured.                                                                    |
| Window size as a count of rows                      | Dropped for a part of the box: box heights work for any row height. The cost is blank space beyond one box on a fast scroll.                                                      |
| Header filters left in the infinite table           | Dropped. A paged table then filters only through a bar beside it.                                                                                                                 |
| One hook, ports and events shared by both contracts | Chosen.                                                                                                                                                                           |
| Headers offered by which ports are bound            | Dropped for a setting: it is said in the template, and each kind has its own default. A new widget kind was refused too.                                                          |

Accepted with it:

- The window uses the AVERAGE row height, so a wrapped cell makes the
  spacers a few pixels off. The tables are single-line lists, and the drift
  corrects itself.
- A rendered-row count is a PIXEL fact: tests count the rows HELD
  (`data-held`), not the rows in the DOM.

### The slice

- **Replace the slice only when the window has left it.** Dropped: blank
  rows on every plain scroll. Batches join ahead of time instead.
- **A share of the rows held as the page's mark.** Dropped for rows: "100
  rows before the end" is the same distance whether one batch is held or
  three. And with three batches kept, a share under two thirds asks the
  dropped batch back for ever — hence the mark asked for on the way there
  only.
- **The scale inside the table widget.** Dropped: a page may want it in
  another cell, or not at all.

### A list whose end is not known

| Option                                          | Verdict                                                                                                                                                  |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. The loader invents a total                   | Dropped. "200 of 200", a percent that reaches 100 and falls back, and a table that never asks for more: a lie every reader must be taught.               |
| B. A second number, `known`, beside `total`     | Dropped. Honest names, but two ports that mean "how long is the list" on three widgets, and every binding has to choose.                                 |
| C. One number and one flag (`total`, `hasMore`) | Chosen. Every reader of `total` already treats it as the upper edge of what it can show; only the "ask for more" test must not trust it. The least code. |
| D. Estimate the total                           | Dropped. The handle would jump when the guess is corrected, and a jump to "80%" could land past the end.                                                 |
| E. No scale until the end is found              | Dropped. It refuses what the user needs: scrolling back and ahead along what is known.                                                                   |

### The rest

- **What stands where a row is on its way.** One message over the blank part
  of the box: declined — it lies over rows when only half the box is blank,
  and antd's table body is its own scroll container, so nothing in it can
  stay in view. Skeleton bars, or a choice of blank / text / skeleton:
  declined until a page needs them — one text is enough. A placeholder the
  host registers by name: declined — a registry for one line of text. The
  text drawn as a repeating background: declined — no test can read it. A
  hardcoded "Loading…": declined — it was the tables' one word a page could
  not change.
- **ProTable for the column menu and the toolbar.** Declined: its menu reads
  ProTable's own state, so taking it means rendering ProTable — its own
  request, pagination and toolbar — in place of tables that read ports and
  emit events, and rebuilding the row window on it.
- **A pin a page configures** (`pin` on the column). Left out: the user's
  own pin would need a third value, "not pinned", to undo it.
- **How a header is dragged.** A drag-and-drop library (dnd-kit, as antd's
  own example of draggable columns has it): declined — a dependency, and
  antd's header cells wrapped in components of ours, for what the
  browser's drag and drop does on a `draggable` cell. A grip icon in every
  header as the one place to grab: declined — a header's room is small, and
  the whole header drags in the grid table, so both tables do the same. A
  drop across the pinned edge that pins or unpins, as in the menu:
  declined — in the menu the sections say what a drop there means; over a
  header nothing does. A setting to turn dragging off: not added — it
  follows `columnMenu`, the setting that says whether the order may change
  at all.
- **When the columns change places under a drag.** On the drop, with a
  line where the column would land (built first): declined by the owner —
  the hand learns where the column goes only by letting it go. While held,
  each swap written to the column state at once: declined — a drag across
  five columns would say `columns-changed` five times and write the store
  five times, and Escape would be a sixth change instead of none. While
  held, as the drag's own order, kept on letting go — chosen.
- **Where in the next column the swap comes.** At its middle (built
  first): stable by itself — the column passed is then on the other side,
  where the same pointer asks for nothing — and declined by the owner: it
  swaps too late. At 15% in, alone: declined — a narrow column past a wide
  one swaps back at once, and so do any two while they slide. By the way
  the pointer moves (only ever pass a column in the direction of travel):
  declined — a hand that trembles travels both ways. At 15% in, and the
  column just passed held back until the pointer comes back behind the
  swap — chosen. (Measured from the POINTER. Measured from the leading
  edge of the header in hand — a wide column grabbed at its far end
  covers its neighbour long before the pointer is in it — is the next
  answer if "too late" comes back; not built.)
- **Where the pointer must be for a swap.** Over the header it passes
  (built first): declined — the hand drifts a few pixels off the header's
  line and the column stops following. Anywhere on the page, by its place
  across alone: declined — a header let go far from the table would have
  moved columns on the way. Anywhere over the table — chosen.
- **How the columns slide.** A CSS transition on the cells: declined —
  the cells do not change a property the browser can ease between, they
  change places in the row. The whole table re-laid by transforms, held
  until the drop (the columns never reorder while dragged): declined — a
  second layout of ours beside antd's, pinned columns and the sticky
  header among it. Remember, reorder, and let each cell go from where it
  stood — chosen: the order on the page is always the real one.
- **Whose menu a link's right click opens.** AG Grid ENTERPRISE was read
  first (its docs and its source, versions 33 to 36), as the grid a user
  may know. There a right click on a cell opens the grid's menu (Copy,
  Paste, Export) and prevents the browser's; nothing is special about a
  link, and no item opens one. The browser's menu comes back four ways:
  Ctrl or Cmd held with the right click (the default; off with
  `allowContextMenuWithControlKey`), `suppressContextMenu` for the whole
  grid, an EMPTY list of items for a column or a cell (`contextMenuItems:
[]`, or `getContextMenuItems` answering `[]` — the grid prevents the
  event only when it showed a menu), and a native listener on the link
  that stops the event before the grid hears it. The COMMUNITY edition
  has no menu and prevents nothing, which is why the option here works in
  the grid table unchanged. Weighed for Wirework: Ctrl + right click as
  the way to the browser's menu — declined: nobody finds it, and on macOS
  Ctrl + click IS the right click; a setting of the table for every link
  in it — declined: a table's `#` and its Name may want different things,
  and a setting of the table says nothing in a list of columns a server
  describes; the whole cell left to the browser, as an empty item list
  does in AG Grid — declined: beside the link the browser's menu has
  nothing of the link's, and the column would lose Copy; an "Open in new
  tab" line in the table's own menu — not built: it would be a second,
  poorer copy of what the browser has. The column's link cell says it, for
  the link alone — chosen.
- **A row as a link.** A page that wants it without a setting: a reaction
  to `row-selected` that calls a navigation with the row's key — possible
  today, but the page then writes the address a second time, beside the
  link cell's. An address pattern of the row's own (`"rowLink":
"/runs/{id}"`): declined — the same second copy, in the table. The
  property of a link column — chosen: the address is written once, and the
  row leads where its link leads. `row-selected` left out when the row is
  a link: declined — a page that keeps the row last opened would lose it.
  Cmd + click on a row opening a new tab, as on a link: not built — a row
  is no anchor, and a widget opens no window; the link in the row is there
  for it.
- **Which key selects cells.** Alt (as some grids): declined — the owner's
  word is Command or the Windows key, and Alt + click saves a link in
  browsers. Command or the Windows key alone (`metaKey`): declined — on
  Windows the Windows key held with a click is nobody's habit and opens
  the Start menu when let go; Ctrl is the key Windows uses where macOS
  uses Command, so both are taken. On macOS Ctrl + click is the right
  click: the cell is selected and the table's menu opens over it, as a
  right click does. Always with a key, no setting: declined — tables
  whose rows lead nowhere would lose the plain drag for nothing. A key
  only where `rowLink` is set, with no setting of its own: declined — a
  page whose row click opens something by a reaction wants it too.
- **How three dots open.** On hover and on a press both (built first):
  declined by the owner — the pointer over the dots had opened the
  actions, so the press that followed closed them. On hover alone, with
  Enter kept for the keyboard (built second): declined by the owner — a
  menu that opens under a passing pointer opens when nobody asked, and
  nothing said what the dots were. On a press, with a tip under the
  pointer — chosen: the pointer's rest says what the dots are, the press
  is the one way to open and to close, and a press anywhere else closes.
  The tip as the browser's own `title`, as a row's icons have it:
  declined — it comes late and cannot be told to step aside for the open
  menu. What the tip says as a setting of the table (`moreActionsText`)
  for the column menu's dots and as the row menu's own `label`: the two
  are configured where each is described.
- **antd's RangePicker for a period.** Dropped for two fields: it loses a
  period with one end empty.
- **Whole days as the period's default, `time: true` to opt in.** Dropped: a
  `timestamp` column is the common case, and days cannot tell the morning's
  runs from the evening's. Accepting a day alone as an end was tried: antd
  takes the day the moment it is complete and the time typed after is lost.
- **The toolbar as a container layout** (any widget inside). Dropped:
  heavier, and its widgets could not reach the table's own state
  (`filtered`) without ports for it.
- **Bar filters, four ways.** Teach the separate `filter-bar` text and dates
  (two more cells and their reactions per table); filters as toolbar items
  (every host writes its own control); ProTable's query form (a second way
  to apply, a form's height above every table); two settings on the table —
  chosen.
- **The browser's text selection for copying.** It cannot take a column
  rectangle, copies a custom cell's button text, and loses rows a virtual
  list takes out of the DOM. antd selects whole rows only, so the rectangle
  is our own code. A third-party grid would replace both tables, and range
  selection is a paid tier of the ones known.

### Scrolling a long list, measured

Measured in Edge with a real mouse wheel on the windowed demo list (CPU
profile, long animation frames). The cell selection costs nothing
measurable. Three things did, and explain three rules above:

- **The playground's State panel** printed every row held on every position
  write. It prints at once after a change when the store was quiet, then not
  again until the store has been quiet for 250 ms (`usePrintedSnapshot`,
  `data-behind`). Layout time over a 250-tick scroll: 580 ms → 62 ms.
- **The table rendered for its own position** when it read the port as
  state. Hence the port is listened to.
- **The window moved at every row**, and antd's table renders every row when
  its data shifts. Hence `windowServes` and `heading`.

Script time for the same scroll: 4.4 s → 2.7 s on the dev server, 1.75 s →
under 1 s in a production build. What is left in development is React's
development-mode cost of rendering antd's table, twice under StrictMode.

### Ten thousand rows, as a scenario

`performance.feature` (steps in `performance.steps.ts`): the fake servers
are told to hold 10 000 runs (`window.wireworkListSize`), a real mouse wheel
scrolls the list a notch a frame, and the time between animation frames is
measured. The scenarios cover the windowed list (by the wheel, by jumps).
Measured on the development server, alone / inside the full suite:

| What                                                  | Median | 95th    | Longest   | Heap    |
| ----------------------------------------------------- | ------ | ------- | --------- | ------- |
| Windowed, 400 notches (about 1 300 rows, six batches) | 17 ms  | 33 / 50 | 67 / 117  | 83 MB   |
| Windowed, jumps to 10 % and 90 % of the list          | 17 ms  | 17 / 33 | 33 / 50   | 75 MB   |
| Appended, 400 notches with 10 000 rows held           | 17 ms  | 33 / 33 | 67 / 67   | ~130 MB |
| Appended, end to end and back                         | 17 ms  | 33      | 33        |         |
| Appended, four arrivals of 2 500 rows                 | 17 ms  | 50 / 67 | 467 / 500 |         |

- A windowed list never holds more than 600 rows nor renders more than a few
  dozen, wherever it stands in the ten thousand.
- A list that appends holds all of them, still renders a few dozen and
  scrolls the same. What costs is an ARRIVAL: 2 500 rows joining thousands
  stop the page for about half a second (the fake server filtering on the
  page's thread, the rows port validating every row again and the State
  panel printing them, together).
- The scenarios assert BOUNDS several times the measured numbers (95 percent
  of the frames within 100 ms, none over 500 ms). They catch a list that
  renders what it holds or a store that grows with the list, not a
  regression of ten percent.
- Not measured: a production build, a slow machine, rows of many columns.
