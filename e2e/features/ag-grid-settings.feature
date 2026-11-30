Feature: The grid table's ports and settings a page rarely changes — and what a host registers for it
  The rest of what a page can say to the grid table: where the column
  menu's state lives (a store path, or a key of the browser's storage),
  filters of the bar that the store holds, which property keys a row, and
  the tools and row actions the application registered itself. Each is one
  setting or one input of the widget, changed here where a page's author
  would change it.

  Scenario: Bound to a store path, the column menu's state lives in the store
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.inputs.columnState" to "ag-grid.columnState"
    And I open the column menu of the table
    And I hide the column "Inbound"
    Then the table has the columns "#, Name, Reference, Status, Started, Runner, Branch, Duration"
    # The state went where the page said — written back by the widget's own event, no reaction of the page's.
    And the state JSON contains '"columnState": {'
    And the state JSON contains '"inbound"'
    # The store's word is the table's: a column pinned there is pinned here.
    When I edit the state JSON setting "ag-grid.columnState.pinned" to the JSON '{ "state": "left" }'
    Then the column "Status" is pinned to the left
    And the table has the columns "Status, #, Name, Reference, Started, Runner, Branch, Duration"

  Scenario: The column state is kept under the key the page names
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.columnStateKey" to "my-grid-columns"
    And I open the column menu of the table
    And I hide the column "Inbound"
    Then the table has the columns "#, Name, Reference, Status, Started, Runner, Branch, Duration"
    And "String(String(localStorage.getItem('my-grid-columns')).includes('inbound'))" in the console answers "true"
    # Nothing went under the key the table makes from its rows' path.
    And "String(localStorage.getItem('wirework:columns:ag-grid.data'))" in the console answers "null"

  Scenario: The bar's filters come from the store when the page binds them
    Given I open the "ag-grid" page
    Then the table has the filters "Reference" above it
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.inputs.filters" to "ag-grid.barFilters"
    And the store holds at "ag-grid.barFilters":
      """
      [{ "id": "message", "label": "Message", "kind": "text" }]
      """
    Then the table has the filters "Message" above it
    When I type "Finished" into the "Message" filter above the table
    Then the first table row is "123457"
    And the state JSON contains '"message": "Finished"'

  Scenario: A table that keeps no periods offers none — not in a header, and the menu's filter says why
    Given I open the "ag-grid" page
    Then the "Started" column header has a calendar icon
    # The page takes the filterBetween input away: a period chosen would have nowhere to live.
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.inputs" to the JSON '{ "rows": "ag-grid.data", "loading": "ag-grid.loading", "columns": "ag-grid.columns", "total": "ag-grid.total", "hasMore": "ag-grid.hasMore", "offset": "ag-grid.offset", "position": "ag-grid.position", "filterIn": "ag-grid.filterIn", "filterLike": "ag-grid.filterLike", "orderBy": "ag-grid.orderBy" }'
    Then the "Started" column header has no filter
    And the "Status" column header has a filter icon
    When I open the filters menu of the table
    Then the filters menu offers "Message, Runner, Started, Status"
    And the "Started" filter of the filters menu says the table keeps no periods
    # The other filters of the menu work as they did.
    When I pick "qa-2" in the "Runner" filter of the filters menu
    Then the filters menu counts 1 filter
    And the first table row is "123457"

  Scenario: With cells that wrap, a page chosen still sends the list where it says
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.wrapCells" to the JSON 'true'
    Then the table row "123456" is more than 32 pixels tall
    # Rows of their own heights: the list goes to its end, gets the next rows, and the pages follow it.
    When I scroll the infinite table to its end
    Then the list holds the rows 1 to 400
    When I go to page 2 of the list
    Then the list stands on page 2
    And the row the list stands at is shown, counting from "123456"
    When I go to page 1 of the list
    Then the list stands on page 1
    And the first table row is "123456"
    And no widget has crashed

  Scenario: Without columns from the store the page's own are shown — and without those, one per field of a row
    Given I open the "ag-grid" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    # The page's own columns wait behind the ones the server described.
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.columns" to the JSON '[{ "title": "Run", "property": "name" }, { "title": "State", "property": "state", "cell": { "kind": "tag", "tones": { "Failed": "danger" } } }]'
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    # The store's list emptied: the setting's columns are the table's.
    When I edit the state JSON setting "ag-grid.columns" to the JSON '[]'
    Then the table has the columns "Run, State"
    And the table row "123456" shows a "danger" tag "Failed" for "state"
    # Neither: a column per field of the first row — the ones no column showed among them.
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.columns" to the JSON '[]'
    Then the table has a column "favorite"
    And the table has a column "message"
    And the table row "123456" shows "qa-1" for "runner"

  Scenario: The bar's own filters may be a list of values and a period too, and the bar may have no title
    Given I open the "ag-grid" page
    Then the table is titled "Runs"
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.title" to ""
    Then the table has no title
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filters" to the JSON '[{ "id": "runner", "label": "Runner", "kind": "values", "options": [{ "value": "qa-1" }, { "value": "qa-2" }] }, { "id": "started", "label": "Started", "kind": "dates" }]'
    Then the table has the filters "Runner, Started" above it
    When I filter from "2026-10-01 00:00" to "2026-10-10 23:59" in the "Started" filter above the table
    Then the infinite table shows "10 rows"
    When I pick "qa-2" in the "Runner" filter above the table
    Then the "Runner" filter above the table holds "qa-2"
    And the state JSON contains '"runner": ['
    # Fewer than the ten of the period: one choice, both filters.
    And the table row "123481" shows "qa-2" for "runner"
    And the filters of the table can be reset

  Scenario: A period of the filters menu has a time at each end unless the page says whole days
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filtersMenu" to the JSON '[{ "name": "dates", "params": { "id": "started", "label": "Started" } }]'
    And I open the filters menu of the table
    And I filter from "2026-10-01 00:00" to "2026-10-10 23:59" in the "Started" filter of the filters menu
    Then the infinite table shows "10 rows"
    And the filters menu counts 1 filter
    And the state JSON contains '"2026-10-10T23:59:00'

  Scenario: The room a list that fills the window leaves under it is the page's to say
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the infinite table ends 96 pixels above the bottom of the window
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.bottomGap" to 40
    Then the infinite table ends 40 pixels above the bottom of the window

  Scenario: A tool the application registered under a standard name takes the standard one's place
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the table toolbar offers "reset-filters, refresh"
    # "refresh" is a standard tool; this application registered its own under that name for the grid.
    And the tool "refresh" of the table is the application's own
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I reload the table
    Then the list holds the rows 1 to 200

  Scenario: A filter the application registered under a standard name takes the standard one's place in the menu
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the filters menu of the table
    # "text" is a standard filter; this application registered its own under that name for the grid.
    Then the "Message" filter of the filters menu is the application's own "text"
    When I type "Finished" into the "Message" filter of the filters menu
    Then the "Message" filter of the filters menu is filtering
    And the filters menu counts 1 filter
    And the state JSON contains '"message": "Finished"'

  Scenario: A period in the filter row filters like the header's
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filterRow" to the JSON 'true'
    And I filter from "2026-10-01 00:00" to "2026-10-10 23:59" in the "Started" filter of the table
    Then the infinite table shows "10 rows"
    # Kept as a moment each end (with the machine's own offset after it).
    And the state JSON contains '"2026-10-01T00:00:00'
    And the state JSON contains '"2026-10-10T23:59:00'

  Scenario: A date column told to filter by whole days takes a day at each end
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    # The columns are data the server described: the page says of "Started" that its period is whole days.
    When I edit the state JSON setting "ag-grid.columns.5.filter" to the JSON '{ "kind": "dates", "time": false }'
    And I filter the "Started" column from "2026-10-01" to "2026-10-10"
    Then the infinite table shows "10 rows"
    And the state JSON contains '"2026-10-10"'
    And the state JSON does not contain '2026-10-10T'

  Scenario: A list that appends and whose end is not known says so, and asks for more at its end
    Given I open the "ag-grid" page
    Then the infinite table shows "200+ rows"
    # The page stops holding a slice: the list holds what it was given and would append the rest.
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.windowed" to the JSON 'false'
    Then the infinite table shows "200 rows, more to load"
    When I expand the "events" panel
    And I scroll the infinite table to its end
    Then the event log shows widget "ag-grid-table" event "more" with payload '{"offset":200}'
    And the event log shows no "window" event

  Scenario: A list nobody tells how many rows there are shows the rows it holds and asks for nothing
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    # No total and no word on whether the list goes on: the two inputs are taken away.
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.inputs" to the JSON '{ "rows": "ag-grid.data", "loading": "ag-grid.loading", "columns": "ag-grid.columns", "offset": "ag-grid.offset", "filterIn": "ag-grid.filterIn", "filterLike": "ag-grid.filterLike", "filterBetween": "ag-grid.filterBetween", "orderBy": "ag-grid.orderBy" }'
    Then the infinite table shows "200 rows"
    When I expand the "events" panel
    And I clear the event log
    And I scroll the infinite table to its end
    And the server has had time to answer
    Then the list holds 200 rows
    And the event log shows no "window" event
    And the event log shows no "more" event

  Scenario: A link opened in another tab is the browser's — the page neither follows it nor hears of it
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I expand the "events" panel
    And I click the link "Smoke suite" in the table row "123460" for another tab
    Then the address is "/demo/ag-grid"
    And the event log shows no "link-clicked" event
    And the event log shows no "row-selected" event

  Scenario: When the grid's code does not arrive the cell says so, and Load again brings the grid
    Given the code of the widgets cannot be fetched
    And I open the "ag-grid" page
    Then the cell "table-grid" says its widget could not be loaded
    When the code of the widgets can be fetched again
    And I load the widget of the cell "table-grid" again
    Then the cell "table-grid" shows its widget
    And the list holds the rows 1 to 200
    And the first table row is "123456"

  Scenario: The rows are keyed by the property the page names
    Given I open the "ag-grid" page
    Then the first table row is "123456"
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.rowKey" to "reference"
    Then the first table row is "REF55456735"
    And the table row "REF55456735" shows "qa-1" for "runner"
    When I click the table row "REF59456736"
    Then the state JSON contains '"selected": "REF59456736"'

  Scenario: A tool the application registered stands among the standard ones and does what a tool may
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.toolbar" to the JSON '[{ "name": "reset-filters" }, { "name": "top" }, { "name": "no-such-tool" }]'
    # A name nobody registered is left out.
    Then the table toolbar offers "reset-filters, top"
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I use the tool "top" of the table
    Then the list holds the rows 1 to 200
    And the first table row is "123456"

  Scenario: A row action the application registered tells the page which row and which action
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.rowActions" to the JSON '[{ "name": "favorite" }, { "name": "mark" }]'
    # Two actions and their cell's padding: 28 pixels more than with one.
    Then the table needs 1090 pixels for its columns
    When I expand the "events" panel
    And I use the action "mark" on the table row "123457"
    Then the event log shows widget "ag-grid-table" event "row-action" with '"name":"mark","key":"123457"' in its payload
    And the state JSON contains '"acted": "mark"'
    # It is not the star's: the row is no favourite for it.
    And the table row "123457" is not a favorite

  Scenario: A position that is in the store when the grid appears is where it stands
    Given I open the "builder" page
    And the store holds at "builder.gridTable.position":
      """
      12
      """
    When I choose the "ag-grid-table" widget
    And I set the setting "height" to "200"
    And I set the "input" port "position" to "builder.gridTable.position"
    And I set the reaction for "load" to call "table-view/load"
    And I set the action parameter "url" for "load" to "/api/v1/view/runs"
    And I set the action parameter "into" for "load" to "builder.gridTable"
    And I set the action parameter "pageSize" for "load" to "23"
    And I add the widget
    Then the list holds 23 rows
    And the server has had time to answer
    # The grid went to the row the store named — it did not write its own top over it.
    And the state JSON contains '"position": 12'
    And the table row "123468" shows "123468" for "id"
    And no widget has crashed

  Scenario: A list that appends asks for its next rows as early as the page says
    Given I open the "builder" page
    When I choose the "ag-grid-table" widget
    And I set the setting "height" to "200"
    And I set the setting "fetchAhead" to "8"
    And I set the reaction for "load" to call "table-view/load"
    And I set the action parameter "url" for "load" to "/api/v1/view/runs"
    And I set the action parameter "into" for "load" to "builder.gridTable"
    And I set the action parameter "pageSize" for "load" to "10"
    And I set the reaction for "more" to call "table-view/load"
    And I set the action parameter "into" for "more" to "builder.gridTable"
    And I click the action parameter "more" for "more"
    And I add the widget
    # Nobody scrolled: of ten rows no more than eight lie under the view, so the next ten are asked for at once.
    Then the list holds 20 rows
    And the server has had time to answer
    # Of twenty, fifteen lie under the view: that is not near enough, and nothing more is asked for.
    And the list holds 20 rows
    # Eight rows from the end the last are fetched — the end itself is not yet in view.
    When I scroll the infinite table to row 9
    Then the list holds 23 rows
    And the infinite table shows "23 of 23"
    And no widget has crashed

  Scenario: A grid as tall as its rows counts a header that wraps
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "max"
    And I type "REF5945673" into the "Reference" filter above the table
    Then the infinite table shows "4 rows"
    And the infinite table's list is 199 pixels tall
    When I edit the state JSON setting "ag-grid.columns.1.title" to "Name of the run as the scheduler wrote it"
    Then the header of the grid is more than 37 pixels tall
    And the infinite table's list is more than 199 pixels tall
    And the infinite table shows all its rows without scrolling

  # Run in the suite's second project: the same Edge, with scrollbars that take room as they do on Windows.
  @scrollbars
  Scenario: A grid as tall as its rows leaves room for a sideways scrollbar that takes room
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the browser's scrollbars take 15 pixels of room
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "max"
    And I type "REF5945673" into the "Reference" filter above the table
    Then the infinite table shows "4 rows"
    And the table scrolls sideways
    # Four rows of one line are 199 pixels with the header and the line under them; the scrollbar's 15 more.
    And the infinite table's list is 214 pixels tall
    And the last row of the table is not covered by the sideways scrollbar

  Scenario: A grid as tall as its rows that scrolls sideways is exactly its rows where scrollbars take no room
    # The suite's browser draws its scrollbars OVER the content (as macOS does): a sideways scrollbar then costs
    # no height. Where scrollbars take room the box is that much taller — the scenario before this one.
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "max"
    And I type "REF5945673" into the "Reference" filter above the table
    Then the infinite table shows "4 rows"
    And the table scrolls sideways
    And the infinite table's list is 199 pixels tall
    And the infinite table shows all its rows without scrolling
