Feature: The grid table's columns — the column menu, pinned columns, and the room they take
  The grid has the tables' own "Columns" button: the user hides columns,
  drags them into another order and pins them to the grid's left or right
  edge, the browser keeps that across a reload, and Reset brings the columns
  back as configured. Every column has a width — 110 pixels, an id column
  88 — and their sum is the least the grid needs: in a narrower box it
  scrolls sideways, in a wider one the columns share the room.

  Scenario: Hidden columns and their order are kept across a reload, apart from the other tables'
    Given I open the "ag-grid" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I open the column menu of the table
    Then the column menu lists "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the columns of the table cannot be reset
    When I hide the column "Inbound"
    And I drag the column "Reference" above the column "#"
    Then the table has the columns "Reference, #, Name, Status, Started, Runner, Branch, Duration"
    And the column menu lists "Reference, #, Name, Inbound, Status, Started, Runner, Branch, Duration"
    # A reload: the page opens as a fresh application, the browser's storage stays.
    When I open the "ag-grid" page
    Then the table has the columns "Reference, #, Name, Status, Started, Runner, Branch, Duration"
    And the list holds the rows 1 to 200
    # The infinite list keeps its own columns.
    When I open the "infinite-list" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"

  Scenario: A hidden column comes back with its checkbox, and Reset forgets what was kept
    Given I open the "ag-grid" page
    When I open the column menu of the table
    And I hide the column "Status"
    Then the table has the columns "#, Name, Reference, Inbound, Started, Runner, Branch, Duration"
    When I show the column "Status"
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the columns of the table cannot be reset
    When I hide the column "Name"
    And I drag the column "#" below the column "Status"
    Then the table has the columns "Reference, Inbound, Status, #, Started, Runner, Branch, Duration"
    And the columns of the table can be reset
    When I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I open the "ag-grid" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"

  Scenario: A required column is listed and cannot be hidden
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I open the column menu of the table
    Then the column "#" cannot be hidden
    # Every column at once: the required one stays.
    When I hide every column of the table
    Then the table has the columns "#"
    And the table row "123456" links "id" to "/demo/runs/123456"
    And the columns of the table can be reset
    When I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"

  # A long scenario of hovered menus over a list of two hundred rows: beside five other workers it needs more than
  # the default half a minute.
  @timeout:90000
  Scenario: Columns are pinned to the left and to the right, and the menu shows them in sections
    Given I open the "ag-grid" page
    When I open the column menu of the table
    # Nothing is pinned: the menu is one section.
    Then the column menu has the sections "COLUMNS"
    And the actions of the column "Status" are "Pin left, Pin right"
    When I pin the column "Status" to the left
    Then the column menu has the sections "PINNED LEFT, COLUMNS"
    # A pinned column offers the way back, and the other edge.
    And the actions of the column "Status" are "Unpin, Pin right"
    When I pin the column "Name" to the right
    Then the column menu has the sections "PINNED LEFT, COLUMNS, PINNED RIGHT"
    # Pinned left stands first, pinned right last — in the grid and in the menu.
    And the table has the columns "Status, #, Reference, Inbound, Started, Runner, Branch, Duration, Name"
    And the column "Status" is pinned to the left
    And the column "Name" is pinned to the right
    And the column "#" is not pinned
    And the column menu shows "Status" pinned to the left
    And the column menu shows "Name" pinned to the right
    # The cells are where their headers are: a pinned column's cell is still its row's.
    And the table row "123456" shows a "danger" tag "Failed" for "state"
    And the table row "123456" links "name" to "/demo/runs/123456"
    # Kept like the rest of the column state: a reload opens the grid the same way.
    When I open the "ag-grid" page
    Then the table has the columns "Status, #, Reference, Inbound, Started, Runner, Branch, Duration, Name"
    And the column "Status" is pinned to the left
    When I open the column menu of the table
    And I unpin the column "Status"
    Then the table has the columns "#, Reference, Inbound, Status, Started, Runner, Branch, Duration, Name"
    And the column "Status" is not pinned
    And the column menu has the sections "COLUMNS, PINNED RIGHT"
    When I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the column "Name" is not pinned

  Scenario: A column dragged beside a pinned one is pinned with it
    Given I open the "ag-grid" page
    When I open the column menu of the table
    And I pin the column "Status" to the left
    And I drag the column "Runner" above the column "Status"
    Then the column menu shows "Runner, Status" pinned to the left
    And the column "Runner" is pinned to the left
    And the table has the columns "Runner, Status, #, Name, Reference, Inbound, Started, Branch, Duration"

  Scenario: The grid scrolls sideways while its columns need more than its box, and they share a box that is wider
    Given I open the "ag-grid" page
    # Nine columns — Reference its own 160 pixels, for its Copy button — and the row actions: more than the page's
    # column is wide.
    Then the table needs 1062 pixels for its columns
    And the table scrolls sideways
    And the "Name" column is 110 pixels wide
    And the "Reference" column is 160 pixels wide
    When I open the column menu of the table
    And I hide the column "Inbound"
    Then the table needs 952 pixels for its columns
    When I hide the column "Reference"
    And I hide the column "Runner"
    And I hide the column "Branch"
    And I hide the column "Duration"
    # Four columns and the row actions need 462 pixels of the 726 there are: the columns share the rest.
    Then the table needs 462 pixels for its columns
    And the table fills its box without a sideways scroll
    And the "Name" column is more than 110 pixels wide

  Scenario: A grid told to have no menus has neither button
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.columnMenu" to the JSON 'false'
    Then the table has no column menu
    # An order nobody could reset is not kept: without the menu a header is not dragged.
    When I drag the header of the "Status" column onto the "Name" column
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filtersMenu" to the JSON '[]'
    Then the table has no filters menu
    # The tools the page listed are still there.
    And the table toolbar offers "reset-filters, refresh"

  Scenario: A long title wraps and the header grows — or, told to keep one line, it is cut and shown whole in a tip
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the header of the grid is 37 pixels tall
    # The columns are data the server described: the second one is given a long title where the grid reads them.
    When I edit the state JSON setting "ag-grid.columns.1.title" to "Name of the run as the scheduler wrote it"
    Then the table has a column "Name of the run as the scheduler wrote it"
    # Nothing is cut: the title takes the lines it needs, and has no tip.
    And the header of the grid is more than 37 pixels tall
    When I rest the pointer on the title of the "Name of the run as the scheduler wrote it" column
    Then no tip is shown
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.oneLineHeaders" to the JSON 'true'
    Then the header of the grid is 37 pixels tall
    When I rest the pointer on the title of the "Name of the run as the scheduler wrote it" column
    Then a tip shows "Name of the run as the scheduler wrote it"
    # A title that fits has no tip.
    When I rest the pointer on the title of the "Runner" column
    Then no tip is shown

  Scenario: A header dragged to another place moves its column, and the column menu knows of it
    Given I open the "ag-grid" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I drag the header of the "Status" column onto the "Name" column
    Then the table has the columns "#, Status, Name, Reference, Inbound, Started, Runner, Branch, Duration"
    When I expand the "events" panel
    Then the event log shows widget "ag-grid-table" event "columns-changed" with '"order":["id","state","name"' in its payload
    # The drag did not sort the column it began on.
    And the "Status" column is sorted none
    # The order is the column menu's state: it lists the columns so, and Reset undoes the drag.
    When I open the column menu of the table
    Then the column menu lists "#, Status, Name, Reference, Inbound, Started, Runner, Branch, Duration"
    And the columns of the table can be reset
    # Kept like the rest of the column state: a reload opens the grid the same way.
    When I open the "ag-grid" page
    Then the table has the columns "#, Status, Name, Reference, Inbound, Started, Runner, Branch, Duration"
    When I open the column menu of the table
    And I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"

  Scenario: A press inside a header's own control is the control's — it does not drag the column
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.filterRow" to the JSON 'true'
    Then the table has filters under the columns "Name, Inbound, Status, Started, Runner, Branch"
    # What selecting the field's text with the mouse is: pressed in the field, moved well past the column's edge.
    # (The grid drags a column by its header, but not from a field or a button in it.)
    When I drag the pointer inside the "Name" filter of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    # And the same from the filter's icon: pressed on it, moved across the columns before it.
    When I drag the pointer from the filter icon of the "Status" column
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I open the column menu of the table
    Then the columns of the table cannot be reset

  Scenario: Cells told to wrap take the lines they need, and the list still gets its next rows
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the table row "123456" is 32 pixels tall
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.wrapCells" to the JSON 'true'
    # "2026-11-01 09:00" does not fit a column of 110 pixels on one line.
    Then the table row "123456" is more than 32 pixels tall
    # Nothing is cut, so nothing has a tip.
    When I rest the pointer on the cell "started" of the table row "123456"
    Then no tip is shown
    And the list stands at row 1 of at least 200
    # The rows are of their own heights now: the list still knows where it stands, and asks at its end.
    When I scroll the infinite table to its end
    Then the list holds the rows 1 to 400
    And the infinite table renders only a window of its rows
    And no widget has crashed
