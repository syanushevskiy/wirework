Feature: The grid table — the archive as an AG Grid
  The AG Grid page lists the archive's three thousand runs in a table of
  another library: AG Grid (its community edition) renders the rows. It is
  the infinite list of the Infinite List page in everything a user does with
  it — the rows are held as a slice, the cells are links and tags, a click
  selects a row, the headers filter and sort on the server — because the
  same code decides; only the rows are drawn by the grid. Its code is LAZY:
  the page that shows the grid asks for it, no other page does.

  Scenario: The grid shows the archive's first two hundred rows, a window of them rendered
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the infinite table shows "200+ rows"
    And the infinite table renders only a window of its rows
    And the first table row is "123456"
    And the table is titled "Runs"
    And the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the table toolbar offers "reset-filters, refresh"
    And no widget has crashed
    # The grid announced itself when it appeared — that is what asked for its rows.
    When I expand the "events" panel
    Then the event log shows widget "ag-grid-table" event "load" with payload '{}'

  Scenario: The grid's code is asked for by the page that shows it, and by no other
    Given I open the "infinite-list" page
    Then the list holds the rows 1 to 200
    And the code of the widget "ag-grid-table" was not loaded
    When I switch to the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the code of the widget "ag-grid-table" was loaded once

  Scenario: Until its code arrives the cell says it is loading, then the grid waits for its rows
    Given the server is slow to answer
    And I open the "ag-grid" page
    Then the cell "table-grid" is loading
    When the server has had time to answer
    Then the cell "table-grid" shows its widget
    And the list holds the rows 1 to 200
    And the infinite table is not loading

  Scenario: While its rows are fetched the grid says so with a spinner over them — on every fetch
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the infinite table is not loading
    And the grid shows no spinner
    When the server becomes slow to answer
    And I reload the table
    Then the infinite table is loading
    And the grid shows its spinner
    # The rows held stay until the new ones replace them.
    And the first table row is "123456"
    When the server has had time to answer
    Then the infinite table is not loading
    And the grid shows no spinner

  Scenario: Told to show that it loads only at first, the grid waits for its first answer and is quiet afterwards
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.loadingIndicator" to "first"
    # The page is left and opened again — the session keeps what was edited —, this time with a slow server.
    And I switch to the "infinite-list" page
    Then the list holds the rows 1 to 200
    When the server becomes slow to answer
    And I switch to the "ag-grid" page
    # The grid is there, its rows are not: it says nothing of them — not even that there are none.
    Then the cell "table-grid" shows its widget
    And the infinite table is waiting for its first answer
    And the infinite table shows "Loading…"
    And the grid shows its spinner
    When the server has had time to answer
    Then the list holds the rows 1 to 200
    And the infinite table is not waiting for its first answer
    And the grid shows no spinner
    # Every later fetch shows nothing: the rows held stay as they are until the new ones replace them.
    When the server becomes slow to answer
    And I reload the table
    Then the infinite table is loading
    And the grid shows no spinner
    When the server has had time to answer
    Then the infinite table is not loading

  Scenario: A list a filter leaves empty says so in place of its rows
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I search the "Name" column for "no run is called this"
    Then the infinite table shows "0 rows"
    And the table has 0 rows
    And the infinite table says "No rows" in place of its rows
    When I reset the filters of the table
    Then the infinite table shows "200+ rows"

  Scenario: Cells are text, links to the run and statuses as tags in a tone
    Given I open the "ag-grid" page
    Then the table row "123456" shows "qa-1" for "runner"
    And the table row "123456" shows "main" for "branch"
    And the table row "123456" links "id" to "/demo/runs/123456"
    And the table row "123456" links "name" to "/demo/runs/123456"
    And the table row "123456" shows a "danger" tag "Failed" for "state"
    And the table row "123457" shows a "success" tag "Success" for "state"
    And the table row "123458" shows a "info" tag "Running" for "state"

  Scenario: A cell the host renders by name — the reference with its Copy button — owns its click
    Given I open the "ag-grid" page
    Then the table row "123456" shows "REF55456735Copy" for "reference"
    When I click Copy in the table row "123456"
    Then the Copy button in the table row "123456" reads "Copied"
    # The button owns its click: the row was not selected by it.
    And the state JSON does not contain '"selected"'

  Scenario: A run opens from its link in the grid
    Given I open the "ag-grid" page
    When I click the link "Smoke suite" in the table row "123460"
    Then the address is "/demo/runs/123460"
    And the "run" page is shown

  Scenario: A click on a row selects it, a link's click does not
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I click the table row "123457"
    Then the state JSON contains '"selected": "123457"'
    And the address is "/demo/ag-grid"

  Scenario: The keyboard reaches a row through its cells — Enter selects it, End goes to the last row known, Home back
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I press "Enter" on the cell "inbound" of the table row "123458"
    Then the state JSON contains '"selected": "123458"'
    # The last row known is where the batch after it is asked for.
    When I press "End" on the cell "inbound" of the table row "123458"
    Then the list holds the rows 1 to 400
    And the infinite table renders only a window of its rows
    # The focus went with it, to a cell of the last row: Home there goes back to the first.
    When I press "Home" with the keyboard
    Then the first table row is "123456"
    # Space selects as Enter does.
    When I press "Space" on the cell "inbound" of the table row "123457"
    Then the state JSON contains '"selected": "123457"'

  Scenario: Tab goes into a cell that holds a link, and Enter there opens the run
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I press "Tab" on the cell "id" of the table row "123460"
    Then the link "123460" of the table holds the keyboard's focus
    When I press "Enter" with the keyboard
    Then the address is "/demo/runs/123460"
    And the "run" page is shown

  Scenario: The star is reached by the keyboard too, and shows while it holds the focus
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the table row "123460" hides the action "favorite"
    When I press "Tab" on the cell "id" of the table row "123460"
    # Back from the link: the control before it is the row's star.
    And I press "Shift+Tab" with the keyboard
    Then the table row "123460" shows the action "favorite"
    When I press "Space" with the keyboard
    Then the table row "123460" is a favorite

  Scenario: A cell is one line — a value that does not fit is cut, and the pointer over it shows it whole
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I rest the pointer on the cell "started" of the table row "123456"
    Then a tip shows "2026-11-01 09:00"
    # A value that fits has no tip.
    When I rest the pointer on the cell "runner" of the table row "123456"
    Then no tip is shown
