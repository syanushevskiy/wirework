Feature: The column menu of a table
  A table with the column menu on has a "Columns" button above it: the
  user hides columns, drags them into another order and pins them to the
  table's left or right edge, the browser keeps that across a reload, and
  Reset brings the columns back as configured. A column the page calls
  required is listed and cannot be hidden. (A table with the setting off has
  no such button: the `NoToolbar` story.) The same order is changed where
  the columns stand: a column's header is dragged onto another.

  Scenario: Hidden columns and their order are kept across a reload
    Given I open the "pagination" page
    Then the table has the columns "#, Name, Reference, Status"
    When I open the column menu of the table
    Then the column menu lists "#, Name, Reference, Status"
    And the columns of the table cannot be reset
    When I hide the column "Reference"
    Then the table has the columns "#, Name, Status"
    When I drag the column "Status" above the column "#"
    Then the table has the columns "Status, #, Name"
    And the column menu lists "Status, #, Name, Reference"
    # A reload: the page opens as a fresh application, the browser's storage stays.
    When I open the "pagination" page
    Then the table has the columns "Status, #, Name"
    And the table has 5 rows

  Scenario: Reset brings the columns back and forgets what was kept
    Given I open the "pagination" page
    When I open the column menu of the table
    And I hide the column "Name"
    And I drag the column "#" below the column "Status"
    Then the table has the columns "Reference, Status, #"
    And the columns of the table can be reset
    When I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Status"
    When I open the "pagination" page
    Then the table has the columns "#, Name, Reference, Status"

  Scenario: A hidden column comes back with its checkbox
    Given I open the "pagination" page
    When I open the column menu of the table
    And I hide the column "Status"
    Then the table has the columns "#, Name, Reference"
    When I show the column "Status"
    Then the table has the columns "#, Name, Reference, Status"
    And the columns of the table cannot be reset

  Scenario: The infinite list has the same menu, kept apart from the runs table's
    Given I open the "pagination" page
    When I open the column menu of the table
    And I hide the column "Name"
    And I open the "infinite-list" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I open the column menu of the table
    And I hide the column "Inbound"
    And I drag the column "Reference" above the column "#"
    Then the table has the columns "Reference, #, Name, Status, Started, Runner, Branch, Duration"
    When I open the "infinite-list" page
    Then the table has the columns "Reference, #, Name, Status, Started, Runner, Branch, Duration"
    And the list holds the rows 1 to 200
    When I open the "pagination" page
    Then the table has the columns "#, Reference, Status"

  Scenario: A required column is listed and cannot be hidden
    Given I open the "infinite-list" page
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I open the column menu of the table
    Then the column "#" cannot be hidden
    # Every column at once: the required one stays.
    When I hide every column of the table
    Then the table has the columns "#"
    And the columns of the table can be reset
    When I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"

  # A long scenario of hovered menus over a list of two hundred rows: beside five other workers it needs more than
  # the default half a minute.
  @timeout:90000
  Scenario: Columns are pinned to the left and to the right, and the menu shows them in sections
    Given I open the "infinite-list" page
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
    And the actions of the column "Name" are "Unpin, Pin left"
    # Pinned left stands first, pinned right last — in the table and in the menu.
    Then the table has the columns "Status, #, Reference, Inbound, Started, Runner, Branch, Duration, Name"
    And the column "Status" is pinned to the left
    And the column "Name" is pinned to the right
    And the column "#" is not pinned
    And the column menu lists "Status, #, Reference, Inbound, Started, Runner, Branch, Duration, Name"
    And the column menu shows "Status" pinned to the left
    And the column menu shows "Name" pinned to the right
    # Kept like the rest of the column state: a reload opens the table the same way.
    When I open the "infinite-list" page
    Then the table has the columns "Status, #, Reference, Inbound, Started, Runner, Branch, Duration, Name"
    And the column "Status" is pinned to the left
    When I open the column menu of the table
    And I unpin the column "Status"
    Then the table has the columns "#, Reference, Inbound, Status, Started, Runner, Branch, Duration, Name"
    And the column "Status" is not pinned
    # The last column pinned left was let go: its section is gone.
    And the column menu has the sections "COLUMNS, PINNED RIGHT"
    # From one edge to the other in one step.
    When I pin the column "Name" to the left
    Then the column menu has the sections "PINNED LEFT, COLUMNS"
    And the column "Name" is pinned to the left
    When I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the column "Name" is not pinned

  Scenario: A column's three dots say "More actions" under the pointer, and open and close at a press
    Given I open the "infinite-list" page
    When I open the column menu of the table
    And I rest the pointer on the three dots of the column "Status"
    Then the three dots say "More actions" under the pointer
    # The pointer resting on them opens nothing.
    And no actions of a column are open
    When I press the three dots of the column "Status"
    Then the actions "Pin left, Pin right" are open
    # A press closes them again.
    When I press the three dots of the column "Status"
    Then no actions of a column are open
    # Open, they close at a press anywhere outside them: elsewhere in the column menu, which stays —
    When I press the three dots of the column "Status"
    Then the actions "Pin left, Pin right" are open
    When I press the caption of the column menu
    Then no actions of a column are open
    And the column menu lists "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    # — and on the page behind.
    When I press the three dots of the column "Status"
    Then the actions "Pin left, Pin right" are open
    When I press the title of the table
    Then no actions of a column are open
    # The keyboard's press is a press: Enter opens them, Escape closes them.
    When I open the column menu of the table
    And I press "Enter" on the three dots of the column "Status"
    Then the actions "Pin left, Pin right" are open
    When I press "Escape" with the keyboard
    Then no actions of a column are open

  Scenario: What the three dots of the column menu say is the table's to configure
    Given I open the "infinite-list" page
    When I edit the state JSON setting "viewModels.widgets.infinite-list.table.default.moreActionsText" to "Pin this column"
    And I open the column menu of the table
    And I rest the pointer on the three dots of the column "Status"
    Then the three dots say "Pin this column" under the pointer

  Scenario: A column dragged beside a pinned one is pinned with it
    Given I open the "infinite-list" page
    When I open the column menu of the table
    And I pin the column "Status" to the left
    And I drag the column "Runner" above the column "Status"
    Then the column menu shows "Runner, Status" pinned to the left
    And the column "Runner" is pinned to the left
    And the table has the columns "Runner, Status, #, Name, Reference, Inbound, Started, Branch, Duration"

  Scenario: A header dragged to another place moves its column, with no menu opened
    Given I open the "pagination" page
    Then the table has the columns "#, Name, Reference, Status"
    # Let go over the first half of another header: before that column.
    When I drag the header of the "Status" column before the "Name" column
    Then the table has the columns "#, Status, Name, Reference"
    # Over the second half: after it.
    When I drag the header of the "#" column after the "Name" column
    Then the table has the columns "Status, Name, #, Reference"
    # The drags sorted nothing: a drag is no click on the header it began on.
    When I expand the "events" panel
    Then the event log shows no "sort-changed" event
    # The order is the column menu's state: it lists the columns so …
    When I open the column menu of the table
    Then the column menu lists "Status, Name, #, Reference"
    And the columns of the table can be reset
    # … a reload keeps it …
    When I open the "pagination" page
    Then the table has the columns "Status, Name, #, Reference"
    # … and Reset undoes the drags.
    When I open the column menu of the table
    And I reset the columns of the table
    Then the table has the columns "#, Name, Reference, Status"

  Scenario: The columns swap while the header is held — letting go keeps them, Escape puts them back
    Given I open the "pagination" page
    Then the table has the columns "#, Name, Reference, Status"
    When I expand the "events" panel
    # The page and the table have said that they loaded: two entries.
    Then the event log has 2 entries
    # Held a little way into the next column, the two have changed places — the button is still down.
    When I hold the header of the "Status" column over the first half of the "Reference" column
    Then the table has the columns "#, Name, Status, Reference"
    And the header of the "Status" column is held
    # Nothing is kept yet: the order is the drag's own until the header is let go.
    And the event log shows no "columns-changed" event
    # Letting go only ends the drag: the columns stay as they stand. (Let go once the columns have stopped: the
    # pointer is then over the column in hand itself — a place that takes the drop like any other on the page.)
    And the columns have stopped sliding
    When I let the header go
    Then the table has the columns "#, Name, Status, Reference"
    And the header of the "Status" column is not held
    And the event log shows widget "antd-table" event "columns-changed" with '"order":["id","name","state","reference"' in its payload
    And the event log has 3 entries
    # A drag past SEVERAL columns is one change: said once, when the header is let go.
    When I drag the header of the "Status" column before the "#" column
    Then the table has the columns "Status, #, Name, Reference"
    And the event log has 4 entries
    # Given up with Escape, the columns go back where they stood — after a drag to the left …
    When I hold the header of the "Reference" column over the first half of the "Name" column
    Then the table has the columns "Status, #, Reference, Name"
    When I give the drag of the header up with Escape
    Then the table has the columns "Status, #, Name, Reference"
    And the header of the "Reference" column is not held
    # … and after one to the right, where the header in hand is the element the page moved.
    When I hold the header of the "Status" column over the second half of the "#" column
    Then the table has the columns "#, Status, Name, Reference"
    When I give the drag of the header up with Escape
    Then the table has the columns "Status, #, Name, Reference"
    And the header of the "Status" column is not held
    # Nothing was said of either.
    And the event log has 4 entries

  Scenario: The infinite list's headers are dragged too — a pinned column among the pinned, never across
    Given I open the "infinite-list" page
    Then the list holds the rows 1 to 200
    When I drag the header of the "Reference" column before the "Name" column
    Then the table has the columns "#, Reference, Name, Inbound, Status, Started, Runner, Branch, Duration"
    # A pinned column stands at its edge whatever the order: dragged towards it, a column that is not pinned
    # passes the others on its way and STOPS beside the pinned one — it does not pass it, and is not pinned.
    When I open the column menu of the table
    And I pin the column "#" to the left
    And I press "Escape" with the keyboard
    And I drag the header of the "Name" column before the "#" column
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the column "Name" is not pinned
    # Two columns pinned to one edge: among them a pinned column moves, and stays pinned.
    When I open the column menu of the table
    And I pin the column "Name" to the left
    And I press "Escape" with the keyboard
    And I drag the header of the "Name" column before the "#" column
    Then the table has the columns "Name, #, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    And the column "Name" is pinned to the left
    # Among the ones not pinned it moves as before.
    When I drag the header of the "Status" column before the "Reference" column
    Then the table has the columns "Name, #, Status, Reference, Inbound, Started, Runner, Branch, Duration"

  Scenario: A press inside a header's own field is the field's — it does not drag the column
    Given I open the "infinite-list" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.infinite-list.table.default.filterRow" to the JSON 'true'
    # What selecting the field's text with the mouse is: pressed in the field, moved well past the column's edge.
    And I drag the pointer inside the "Name" filter of the table
    Then the table has the columns "#, Name, Reference, Inbound, Status, Started, Runner, Branch, Duration"
    When I open the column menu of the table
    Then the columns of the table cannot be reset

  Scenario: A table without the column menu keeps no order: its headers are not dragged
    Given I open the "pagination" page
    When I edit the state JSON setting "viewModels.widgets.pagination.table.default.columnMenu" to the JSON 'false'
    Then the table has no column menu
    When I drag the header of the "Status" column before the "Name" column
    Then the table has the columns "#, Name, Reference, Status"
