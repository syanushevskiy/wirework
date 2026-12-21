Feature: The grid table's filters — in its headers, above it, and behind its "Filters" button
  The grid is filtered and sorted on the SERVER, as the tables are: a header
  whose column the server offers values for opens a list to pick from, one
  it calls filterable without values a search box, a date column a period,
  and a click on a sortable header orders the rows — ascending, descending,
  not at all. The bar above the grid has a filter of its own, always in
  view. And the grid has one thing more: a FILTERS MENU beside the column
  menu — filters that are not a column's, behind a button that says how
  many of them are filtering. Three kinds are standard (a list of values, a
  text, a period); the fourth on this page, "Only failed runs", is a filter
  the application registered itself. Whichever way a filter was chosen, it
  is one choice: the same request, the same "Reset Filters".

  Scenario: What a header can filter by comes from the server's description
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    # Status and Inbound come with values: a filter icon. Name is filterable without values: a SEARCH icon.
    And the "Status" column header has a filter icon
    And the "Inbound" column header has a filter icon
    And the "Name" column header has a search icon
    And the "Started" column header has a calendar icon
    # The server calls # not filterable and says nothing about Reference.
    And the "#" column header has no filter
    And the "Reference" column header has no filter

  Scenario: A values filter in a column header re-requests the rows that match
    Given I open the "ag-grid" page
    And I expand the "events" panel
    When I open the header filter of the "Status" column
    # The server's null ("no value") is not on offer.
    Then the header filter offers "Queued, Running, Success, Failed"
    When I tick "Failed" in the header filter
    Then the header filter holds "Failed"
    When I apply the header filter
    Then the event log shows widget "ag-grid-table" event "filter-changed" with payload '{"filterIn":{"state":["Failed"]},"filterLike":{},"filterBetween":{}}'
    # More than a batch of the three thousand runs failed: the first two hundred of them are held.
    And the list holds the rows 1 to 200
    And the first table row is "123456"
    And the table row "123460" shows a "danger" tag "Failed" for "state"
    And the state JSON contains '"filterIn": {'
    # The box a header opens is not the header: nothing pressed in it sorted the column.
    And the "Status" column is sorted none
    And the state JSON does not contain '"ASC"'
    When I open the header filter of the "Status" column
    And I reset the header filter
    Then the table row "123457" shows a "success" tag "Success" for "state"
    And the state JSON contains '"filterIn": {}'

  Scenario: A text filter searches the column on the server
    Given I open the "ag-grid" page
    When I search the "Name" column for "suite"
    Then the table has 1 row
    And the table row "123460" shows "Smoke suite" for "name"
    And the infinite table shows "1 rows"
    And the state JSON contains '"name": "suite"'
    When I clear the search of the "Name" column
    Then the infinite table shows "200+ rows"
    And the state JSON contains '"filterLike": {}'

  Scenario: The search of a column filters as the text is typed, and Done only closes it
    Given I open the "ag-grid" page
    When I type "suite" into the search of the "Name" column
    # Nothing was pressed: the pause after the last letter searched.
    Then the table has 1 row
    And the search of the column is open, with no "Search" button
    When I close the search of the column
    Then the infinite table shows "1 rows"
    And the state JSON contains '"name": "suite"'

  Scenario: A date column is filtered by a period
    Given I open the "ag-grid" page
    Then the "Started" column is filtered by a period
    When I filter the "Started" column from "2026-10-01 00:00" to "2026-10-10 23:59"
    # Fewer rows than a batch came back: that is all of them.
    Then the infinite table shows "10 rows"
    And the list's end is known
    When I clear the period of the "Started" column
    Then the infinite table shows "200+ rows"
    And the list's end is not known

  Scenario: A click on a sortable header orders the rows on the server
    Given I open the "ag-grid" page
    Then the first table row is "123456"
    And the "Name" column is sorted none
    When I click the "Name" column header
    Then the state JSON contains '"name": "ASC"'
    And the "Name" column is sorted ascending
    When I click the "Name" column header
    Then the state JSON contains '"name": "DESC"'
    And the "Name" column is sorted descending
    And the first table row is "123460"
    When I click the "Name" column header
    Then the state JSON contains '"orderBy": {}'
    And the "Name" column is sorted none
    And the first table row is "123456"

  Scenario: The keyboard sorts too — Enter on a sortable header
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I press "Enter" on the header of the "Name" column
    Then the "Name" column is sorted ascending
    And the state JSON contains '"name": "ASC"'
    When I press "Enter" on the header of the "Name" column
    Then the "Name" column is sorted descending
    And the first table row is "123460"

  Scenario: A header keeps the keyboard while the rows it asked for are on their way
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When the server becomes slow to answer
    And I press "Enter" on the header of the "Name" column
    Then the infinite table is loading
    And the "Name" column is sorted ascending
    # The rows are still loading: the header is where the focus was left, and the next key is its own.
    When I press "Enter" with the keyboard
    Then the "Name" column is sorted descending
    When the server has had time to answer
    Then the first table row is "123460"

  Scenario: The keyboard reaches a header's filter — Tab goes into the header, Enter opens the box
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I press "Tab" on the header of the "Status" column
    And I press "Enter" with the keyboard
    Then the header filter offers "Queued, Running, Success, Failed"
    # Enter on the filter's trigger was the trigger's: it did not sort the column.
    And the "Status" column is sorted none

  Scenario: A grid told not to offer its headers has no filter in them and does not sort
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.headerFilters" to the JSON 'false'
    Then the "Status" column header has no filter
    And the "Name" column header has no filter
    When I click the "Name" column header
    And the server has had time to answer
    Then the state JSON does not contain '"ASC"'
    And the first table row is "123456"
    # The bar and the filters menu still filter.
    When I type "REF55" into the "Reference" filter above the table
    Then the table has 1 row

  Scenario: A menu filter that names no property says so, and a name nobody registered is left out
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filtersMenu" to the JSON '[{ "name": "text", "params": { "label": "Broken" } }, { "name": "no-such-filter", "params": { "label": "Unknown" } }]'
    And I open the filters menu of the table
    Then the filters menu offers "Broken"
    And the "Broken" filter of the filters menu says it names no property
    And the filters menu counts 0 filters
    # Nothing to show at all: no button that would open nothing.
    When I close the filters menu of the table
    And I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filtersMenu" to the JSON '[{ "name": "no-such-filter" }]'
    Then the table has no filters menu

  Scenario: The filter above the grid filters the list, and Reset Filters takes it away
    Given I open the "ag-grid" page
    Then the table has the filters "Reference" above it
    And the filters of the table cannot be reset
    When I type "REF55" into the "Reference" filter above the table
    Then the table has 1 row
    And the "Reference" filter above the table holds "REF55"
    And the filters of the table can be reset
    When I reset the filters of the table
    Then the infinite table shows "200+ rows"
    And the "Reference" filter above the table holds ""

  Scenario: The filter row puts every column's filter under its title — one choice with the header's
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filterRow" to the JSON 'true'
    Then the table has filters under the columns "Name, Inbound, Status, Started, Runner, Branch"
    And the "Name" filter of the table is a search field
    And the "Status" filter of the table is a list of values
    When I type "suite" into the "Name" filter of the table
    Then the table has 1 row
    And the "Name" filter of the table holds "suite"
    When I type "" into the "Name" filter of the table
    Then the infinite table shows "200+ rows"
    When I pick "Failed" in the "Status" filter of the table
    Then the "Status" filter of the table holds "Failed"
    And the table row "123460" shows a "danger" tag "Failed" for "state"
    # A control under a title is not the title: nothing done in it sorted the column.
    And the "Status" column is sorted none
    # The header's own box shows the same choice.
    When I open the header filter of the "Status" column
    Then the header filter holds "Failed"

  Scenario: The bar stands where the page says, the export is named by it, and an empty list says the page's words
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the bar of the table is aligned right
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.toolbarAlign" to "left"
    Then the bar of the table is aligned left
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.exportName" to "runs-of-the-archive"
    And I open the cell menu on "inbound" of the table row "123456"
    And I choose "Export as CSV" in the cell menu and keep the file
    Then the exported file is "runs-of-the-archive.csv" with 201 lines, the first "#,Name,Reference,Inbound,Status,Started,Runner,Branch,Duration"
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.emptyText" to "No run matches"
    And I search the "Name" column for "no run is called this"
    Then the infinite table says "No run matches" in place of its rows

  Scenario: Reload starts the list again from its first rows
    Given I open the "ag-grid" page
    And I expand the "events" panel
    Then the list holds the rows 1 to 200
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I reload the table
    Then the event log shows widget "ag-grid-table" event "refresh" with payload '{}'
    And the list holds the rows 1 to 200
    And the first table row is "123456"

  Scenario: The filters menu lists the filters the page gave it, and none is filtering at first
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the filters menu counts 0 filters
    When I open the filters menu of the table
    Then the filters menu offers "Message, Runner, Started, Status"
    And the "Runner" filter of the filters menu is not filtering
    And "Only failed runs" is off in the filters menu

  Scenario: A text filter of the menu filters by a property no column shows
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the filters menu of the table
    And I type "Finished" into the "Message" filter of the filters menu
    Then the "Message" filter of the filters menu holds "Finished"
    And the "Message" filter of the filters menu is filtering
    And the filters menu counts 1 filter
    And the state JSON contains '"message": "Finished"'
    # Every run that finished succeeded: the first row is not the failed 123456 any more.
    And the first table row is "123457"
    And the table row "123457" shows a "success" tag "Success" for "state"
    When I type "" into the "Message" filter of the filters menu
    Then the filters menu counts 0 filters
    And the first table row is "123456"

  Scenario: A values filter of the menu and the column's header are one choice
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the filters menu of the table
    And I pick "qa-2" in the "Runner" filter of the filters menu
    Then the "Runner" filter of the filters menu holds "qa-2"
    And the "Runner" filter of the filters menu shows its clear button beside its arrow
    And the filters menu counts 1 filter
    And the first table row is "123457"
    And the table row "123457" shows "qa-2" for "runner"
    When I close the filters menu of the table
    # The header of the same column shows what the menu chose — and what it adds, the menu shows.
    And I open the header filter of the "Runner" column
    Then the header filter holds "qa-2"
    When I tick "qa-3" in the header filter
    And I apply the header filter
    And I open the filters menu of the table
    Then the "Runner" filter of the filters menu holds "qa-2, qa-3"

  Scenario: A period of the menu filters by whole days
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the filters menu of the table
    And I filter from "2026-10-01" to "2026-10-10" in the "Started" filter of the filters menu
    Then the "Started" filter of the filters menu holds "2026-10-01, 2026-10-10"
    And the filters menu counts 1 filter
    And the infinite table shows "10 rows"

  Scenario: A filter the application registered — one switch — filters like any other
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the filters menu of the table
    And I turn on "Only failed runs" in the filters menu
    Then the "Status" filter of the filters menu is filtering
    And the filters menu counts 1 filter
    And the state JSON contains '"state": ['
    And the table row "123460" shows a "danger" tag "Failed" for "state"
    When I close the filters menu of the table
    # It is the Status column's own choice: its header says "Failed".
    And I open the header filter of the "Status" column
    Then the header filter holds "Failed"
    When I apply the header filter
    And I open the filters menu of the table
    And I turn off "Only failed runs" in the filters menu
    Then the filters menu counts 0 filters
    And the table row "123457" shows a "success" tag "Success" for "state"

  Scenario: Reset in the menu clears the menu's filters and leaves the others
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I type "REF59" into the "Reference" filter above the table
    And I open the filters menu of the table
    And I pick "qa-2" in the "Runner" filter of the filters menu
    And I turn on "Only failed runs" in the filters menu
    Then the filters menu counts 2 filters
    When I reset the filters menu
    Then the filters menu counts 0 filters
    And the "Runner" filter of the filters menu holds ""
    And "Only failed runs" is off in the filters menu
    # What the bar filters by is not the menu's to clear.
    And the "Reference" filter above the table holds "REF59"
    And the state JSON contains '"reference": "REF59"'
    And the filters of the table can be reset

  Scenario: Reset Filters above the grid clears what the menu chose too
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the filters menu of the table
    And I pick "qa-2" in the "Runner" filter of the filters menu
    And I close the filters menu of the table
    Then the filters menu counts 1 filter
    When I reset the filters of the table
    Then the filters menu counts 0 filters
    And the infinite table shows "200+ rows"
    And the state JSON contains '"filterIn": {}'
