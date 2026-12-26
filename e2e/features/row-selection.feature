Feature: Row selection and bulk actions — rows ticked with checkboxes, and buttons that act on them
  A table told to select rows (`rowSelection: "multiple"`) has a checkbox at
  the start of every row and one in its header for all the rows it holds.
  What is selected is the rows' KEYS at a store path of the page, so the
  page reads it anywhere and decides when it is cleared. A button in the bar
  acts on the rows selected (a BULK action), a button in a row on that row;
  both are described in the page's JSON and need no code of their own.
  The "Row selection" page shows it on twelve invoices, INV-1001 to INV-1012.
  (doc/ADR/0031-row-selection-and-bulk-actions.md)

  # ------------------------------ the checkboxes ------------------------------

  Scenario: The Row selection page lists twelve invoices, each with a checkbox, and nothing selected
    Given I open the "selection" page
    Then the table has 12 rows
    And the table has a checkbox on every row
    And the checkbox for all rows is unticked
    And the table says nothing of a selection
    And the echo widget at "selection.selected" shows "[]"

  Scenario: Ticking a row's checkbox selects the row — the bar counts it, the store holds its key, the row is marked
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1002"
    Then the table says "1 selected"
    And the echo widget at "selection.selected" shows '["INV-1002"]'
    And the table row "INV-1002" is marked as selected
    And the table row "INV-1003" is not marked as selected
    And the checkbox for all rows is half

  Scenario: A checkbox selects a row and never opens it; a click on the row opens it and selects nothing
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1002"
    Then the echo widget at "selection.opened" shows "∅"
    When I click the table row "INV-1005"
    Then the echo widget at "selection.opened" shows '"INV-1005"'
    And the table rows "INV-1002" have their checkboxes ticked

  Scenario: Unticking the only selected row leaves nothing selected
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1002"
    And I untick the checkbox of the table row "INV-1002"
    Then the table says nothing of a selection
    And the echo widget at "selection.selected" shows "[]"
    And the checkbox for all rows is unticked

  Scenario: The keys are kept in the order the rows were selected
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1005"
    And I tick the checkbox of the table row "INV-1002"
    Then the echo widget at "selection.selected" shows '["INV-1005","INV-1002"]'
    And the table rows "INV-1002, INV-1005" have their checkboxes ticked

  Scenario: The header's checkbox selects every row, and pressed again none
    Given I open the "selection" page
    When I press the checkbox for all rows
    Then the table says 12 rows are selected
    And the checkbox for all rows is ticked
    When I press the checkbox for all rows
    Then the table says nothing of a selection
    And the table rows "" have their checkboxes ticked

  Scenario: With some rows selected the header's checkbox is half ticked, and a press selects the rest
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1007"
    Then the checkbox for all rows is half
    When I press the checkbox for all rows
    Then the checkbox for all rows is ticked
    And the table says 12 rows are selected
    # What was selected first is first still.
    And the echo widget at "selection.selected" shows '["INV-1007","INV-1001","INV-1002","INV-1003","INV-1004","INV-1005","INV-1006","INV-1008","INV-1009","INV-1010","INV-1011","INV-1012"]'

  Scenario: Shift takes every row from the last one pressed to this one
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1003"
    And I press the checkbox of the table row "INV-1007" holding Shift
    Then the table says 5 rows are selected
    And the table rows "INV-1003, INV-1004, INV-1005, INV-1006, INV-1007" have their checkboxes ticked

  Scenario: Shift on a selected row lets the whole range go
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1003"
    And I press the checkbox of the table row "INV-1007" holding Shift
    And I untick the checkbox of the table row "INV-1007"
    And I press the checkbox of the table row "INV-1004" holding Shift
    Then the table rows "INV-1003" have their checkboxes ticked
    And the table says 1 row is selected

  Scenario: A range never begins at a row of a selection that is gone — after a bulk action or Clear, Shift selects one row
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1003"
    And I press the tool "Mark as paid" of the table
    Then the table says nothing of a selection
    When I press the checkbox of the table row "INV-1007" holding Shift
    Then the table rows "INV-1007" have their checkboxes ticked
    When I clear the selection of the table
    And I press the checkbox of the table row "INV-1010" holding Shift
    Then the table rows "INV-1010" have their checkboxes ticked

  Scenario: A checkbox is pressed by the keyboard
    Given I open the "selection" page
    When I press Space on the checkbox of the table row "INV-1004"
    Then the table rows "INV-1004" have their checkboxes ticked
    When I press Space on the checkbox of the table row "INV-1004"
    Then the table says nothing of a selection

  Scenario: Clear in the bar selects no row
    Given I open the "selection" page
    When I press the checkbox for all rows
    And I clear the selection of the table
    Then the table rows "" have their checkboxes ticked
    And the echo widget at "selection.selected" shows "[]"

  Scenario: Every change of the selection is an event the page hears, with all the keys
    Given I open the "selection" page
    When I expand the "events" panel
    And I tick the checkbox of the table row "INV-1002"
    And I tick the checkbox of the table row "INV-1009"
    Then the event log shows widget "antd-table" event "row-selection-changed" from cell "table-invoices"
    And the event log shows widget "antd-table" event "row-selection-changed" with "INV-1009" in its payload
    And the event log shows widget "antd-table" event "row-selection-changed" with "INV-1002" in its payload

  Scenario: The selection is the page's state — written to the store, the table shows it
    Given I open the "selection" page
    When I edit the state JSON setting "selection.selected" to the JSON '["INV-1003", "INV-1009"]'
    Then the table rows "INV-1003, INV-1009" have their checkboxes ticked
    And the table says 2 rows are selected
    And the tool "Mark as paid" of the table can be pressed

  Scenario: A key stays selected while the table holds no row for it — the page clears what it acted on
    Given I open the "selection" page
    When I edit the state JSON setting "selection.selected" to the JSON '["INV-1003", "INV-9999"]'
    Then the table rows "INV-1003" have their checkboxes ticked
    # The bar counts the keys, and says how many of them it holds no row for.
    And the table says "2 selected (1 not shown)"

  Scenario: The checkboxes stand in the row actions' column, which is no data column
    Given I open the "selection" page
    Then the table has the columns "#, Customer, Amount, Status, Due"
    # Five columns of 110 pixels, and a checkbox, two buttons and the three dots of 28 with the cell's 16.
    And the table needs 678 pixels for its columns
    When I open the column menu of the table
    Then the column menu lists "#, Customer, Amount, Status, Due"

  Scenario: The export holds the data and nothing of the checkboxes
    Given I open the "selection" page
    When I press the checkbox for all rows
    And I open the cell menu on "customer" of the table row "INV-1002"
    And I choose "Export as CSV" in the cell menu and keep the file
    Then the exported file is "selection-rows.csv" with 13 lines, the first "#,Customer,Amount,Status,Due"

  # ------------------------------ bulk actions ------------------------------

  Scenario: The bar's bulk actions wait for a row to be selected; a tool that needs none does not
    Given I open the "selection" page
    Then the table toolbar offers "button, selection-remind, button, button"
    And the table's bar has the buttons "mark-paid, remove, restore"
    And the tool "Mark as paid" of the table waits for rows to be selected
    And the tool "Mark as paid" of the table says why it waits: "Select rows first"
    And the tool "Delete" of the table waits for rows to be selected
    And the tool "Remind" of the table waits for rows to be selected
    And the tool "Start over" of the table can be pressed
    When I tick the checkbox of the table row "INV-1001"
    Then the tool "Mark as paid" of the table can be pressed
    And the tool "Delete" of the table can be pressed
    And the tool "Remind" of the table can be pressed

  Scenario: A bulk action acts on the rows selected and on no other, and the page clears the selection
    Given I open the "selection" page
    Then the table row "INV-1001" shows a "default" tag "Draft" for "status"
    And the table row "INV-1002" shows a "info" tag "Sent" for "status"
    When I tick the checkbox of the table row "INV-1001"
    And I tick the checkbox of the table row "INV-1002"
    And I press the tool "Mark as paid" of the table
    Then the table row "INV-1001" shows a "success" tag "Paid" for "status"
    And the table row "INV-1002" shows a "success" tag "Paid" for "status"
    And the table row "INV-1004" shows a "default" tag "Draft" for "status"
    And the echo widget at "selection.last" shows '"Marked 2 invoices as paid"'
    And the table says nothing of a selection
    And the tool "Mark as paid" of the table waits for rows to be selected

  Scenario: A bulk action on one row names it
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1004"
    And I press the tool "Mark as paid" of the table
    Then the echo widget at "selection.last" shows '"Marked INV-1004 as paid"'

  Scenario: A dangerous bulk action asks first, counting the rows — Cancel changes nothing
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1002"
    And I tick the checkbox of the table row "INV-1003"
    And I tick the checkbox of the table row "INV-1004"
    And I press the tool "Delete" of the table
    Then I am asked "Delete the selected invoices (3)?"
    When I cancel
    Then the table has 12 rows
    And the table says 3 rows are selected
    And the echo widget at "selection.last" shows '"Nothing yet"'

  Scenario: Confirmed, the bulk action deletes the rows selected
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1002"
    And I tick the checkbox of the table row "INV-1003"
    And I tick the checkbox of the table row "INV-1004"
    And I press the tool "Delete" of the table
    And I confirm
    Then the table has 9 rows
    And the table has no row "INV-1003"
    And the echo widget at "selection.last" shows '"Deleted 3 invoices"'
    And the table says nothing of a selection

  Scenario: A bulk action is one event — the button's id and the keys of the rows selected
    Given I open the "selection" page
    When I expand the "events" panel
    And I tick the checkbox of the table row "INV-1002"
    And I tick the checkbox of the table row "INV-1006"
    And I press the tool "Mark as paid" of the table
    Then the event log shows widget "antd-table" event "toolbar-action" from cell "table-invoices"
    And the event log shows widget "antd-table" event "toolbar-action" with "mark-paid" in its payload
    And the event log shows widget "antd-table" event "toolbar-action" with "INV-1006" in its payload

  Scenario: A tool of the bar that is no bulk action acts with nothing selected
    Given I open the "selection" page
    When I press the checkbox for all rows
    And I press the tool "Delete" of the table
    Then I am asked "Delete the selected invoices (12)?"
    When I confirm
    Then the table has 0 rows
    And the table says nothing of a selection
    # A table that holds no row has none to select.
    And the checkbox for all rows cannot be pressed
    When I press the tool "Start over" of the table
    Then the table has 12 rows
    And the echo widget at "selection.last" shows '"Started over"'

  Scenario: The page's own tool acts on the selection too, and leaves it selected
    Given I open the "selection" page
    When I expand the "events" panel
    And I tick the checkbox of the table row "INV-1002"
    And I tick the checkbox of the table row "INV-1008"
    And I press the tool "Remind" of the table
    And I choose "By SMS" in the menu of the tool
    Then the echo widget at "selection.last" shows '"Sent 2 reminders by SMS"'
    And the table says 2 rows are selected
    And the event log shows widget "antd-table" event "toolbar-action" with "selection-remind" in its payload

  # ------------------------------ a row's buttons ------------------------------

  Scenario: A row carries the buttons the page describes — one always in view, one under the pointer
    Given I open the "selection" page
    Then the table row "INV-1003" has the buttons "mark-paid, remove"
    And the table row "INV-1003" shows the button "Mark as paid"
    And the table row "INV-1003" hides the button "Delete"
    When I hover the table row "INV-1003"
    Then the table row "INV-1003" shows the button "Delete"
    And the table row "INV-1004" hides the button "Delete"

  Scenario: A row's button acts on its row, without opening or selecting it
    Given I open the "selection" page
    When I expand the "events" panel
    And I press the button "Mark as paid" of the table row "INV-1002"
    Then the table row "INV-1002" shows a "success" tag "Paid" for "status"
    And the echo widget at "selection.last" shows '"Marked INV-1002 as paid"'
    And the echo widget at "selection.opened" shows "∅"
    And the table says nothing of a selection
    And the event log shows widget "antd-table" event "row-action" with "mark-paid" in its payload

  Scenario: A row's dangerous button asks first — Cancel keeps the row, OK deletes it
    Given I open the "selection" page
    When I press the button "Delete" of the table row "INV-1005"
    Then I am asked "Delete this invoice?"
    When I cancel
    Then the table has 12 rows
    When I press the button "Delete" of the table row "INV-1005"
    And I confirm
    Then the table has 11 rows
    And the table has no row "INV-1005"
    And the echo widget at "selection.last" shows '"Deleted INV-1005"'
    # The answer was given outside the row: it opened nothing.
    And the echo widget at "selection.opened" shows "∅"

  Scenario: A row deleted by its own button leaves the selection
    Given I open the "selection" page
    When I tick the checkbox of the table row "INV-1003"
    And I tick the checkbox of the table row "INV-1004"
    And I press the button "Delete" of the table row "INV-1003"
    And I confirm
    Then the table says 1 row is selected
    And the echo widget at "selection.selected" shows '["INV-1004"]'

  # ------------------------------ a row's three dots ------------------------------

  Scenario: A row's three dots say what they are under the pointer, and open their menu at a press
    Given I open the "selection" page
    # In view under the pointer, like the row's other actions.
    Then the table row "INV-1003" hides the button "More actions"
    When I rest the pointer on the three dots of the table row "INV-1003"
    Then the table row "INV-1003" shows the button "More actions"
    And the three dots say "More actions" under the pointer
    # The pointer resting on them opens nothing.
    And the three dots of the table row "INV-1003" are closed
    When I press the three dots of the table row "INV-1003"
    Then the three dots of the table row "INV-1003" offer "Mark as sent, Delete…"
    # A press closes the menu again.
    When I press the three dots of the table row "INV-1003"
    Then the three dots of the table row "INV-1003" are closed
    # Open, it closes at a press anywhere outside it — and nothing of that opens the row.
    When I press the three dots of the table row "INV-1003"
    Then the three dots of the table row "INV-1003" offer "Mark as sent, Delete…"
    When I press the title of the table
    Then the three dots of the table row "INV-1003" are closed
    And the echo widget at "selection.opened" shows "∅"

  Scenario: An item of a row's menu acts on its row — after its question, when it has one
    Given I open the "selection" page
    When I expand the "events" panel
    And I choose "Mark as sent" in the three dots of the table row "INV-1001"
    Then the table row "INV-1001" shows a "info" tag "Sent" for "status"
    And the echo widget at "selection.last" shows '"Marked INV-1001 as sent"'
    And the echo widget at "selection.opened" shows "∅"
    And the event log shows widget "antd-table" event "row-action" with "mark-sent" in its payload
    When I choose "Delete…" in the three dots of the table row "INV-1005"
    Then I am asked "Delete this invoice?"
    When I cancel
    Then the table has 12 rows
    When I choose "Delete…" in the three dots of the table row "INV-1005"
    And I confirm
    Then the table has 11 rows
    And the table has no row "INV-1005"
    And the echo widget at "selection.last" shows '"Deleted INV-1005"'

  Scenario: The three dots are named by the page — and described wrongly they are the page's problem, never dots silently missing
    Given I open the "selection" page
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.rowActions" to the JSON '[{ "name": "menu", "params": { "label": "Invoice actions", "pinned": true, "items": [{ "id": "mark-sent", "label": "Mark as sent" }] } }]'
    # Pinned: in view without the pointer.
    Then the table row "INV-1003" shows the button "Invoice actions"
    When I rest the pointer on the three dots of the table row "INV-1003"
    Then the three dots say "Invoice actions" under the pointer
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.rowActions" to the JSON '[{ "name": "menu", "params": { "items": [] } }]'
    Then the cell "table-invoices" shows the problem "rowActions.0.params.items"
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.rowActions" to the JSON '[{ "name": "menu", "params": { "items": [{ "id": "mark-sent", "label": "Mark as sent" }, { "id": "mark-sent", "label": "Again" }] } }]'
    Then the cell "table-invoices" shows the problem "rowActions.0.params.items.1.id"

  # ------------------- the table as a page author changes it -------------------

  Scenario: Without row selection the table has no checkboxes, and its row buttons stay
    Given I open the "selection" page
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.rowSelection" to "none"
    Then the table has no row checkboxes
    And the table row "INV-1003" has the buttons "mark-paid, remove"
    And the tool "Mark as paid" of the table waits for rows to be selected
    # A checkbox less: 28 pixels.
    And the table needs 650 pixels for its columns

  Scenario: A button added to the bar in the page's JSON is there at once
    Given I open the "selection" page
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.toolbar" to the JSON '[{ "name": "button", "params": { "id": "restore", "label": "Start over" } }, { "name": "button", "params": { "id": "mark-paid", "label": "Pay them", "icon": "send", "needsSelection": true } }]'
    Then the table's bar has the buttons "restore, mark-paid"
    And the tool "Pay them" of the table waits for rows to be selected
    When I tick the checkbox of the table row "INV-1001"
    And I press the tool "Pay them" of the table
    Then the table row "INV-1001" shows a "success" tag "Paid" for "status"

  Scenario: A button the page describes wrongly is a problem the page says — never a button silently missing
    Given I open the "selection" page
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.toolbar" to the JSON '[{ "name": "button", "params": { "id": "restore", "label": "Start over" } }, { "name": "button", "params": { "label": "No id" } }]'
    # The table's template is refused, at the place that is wrong: the second tool's params have no id.
    Then the cell "table-invoices" shows the problem "toolbar.1.params.id"
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.toolbar" to the JSON '[{ "name": "button", "params": { "id": "restore", "label": "Start over", "icon": "rocket" } }]'
    Then the cell "table-invoices" shows the problem "toolbar.0.params.icon"
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.toolbar" to the JSON '[{ "name": "button", "params": { "id": "restore", "label": "Start over", "icon": "reload" } }]'
    Then the table's bar has the buttons "restore"

  Scenario: A row's button is in view only under the pointer unless the page pins it
    Given I open the "selection" page
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.rowActions" to the JSON '[{ "name": "button", "params": { "id": "mark-paid", "label": "Mark as paid", "icon": "check" } }]'
    Then the table row "INV-1003" has the buttons "mark-paid"
    And the table row "INV-1003" hides the button "Mark as paid"
    When I hover the table row "INV-1003"
    Then the table row "INV-1003" shows the button "Mark as paid"

  Scenario: A table whose selection is bound to no store path keeps it itself, and its bulk actions still get the keys
    Given I open the "selection" page
    When I edit the state JSON setting "viewModels.widgets.selection.table.default.inputs" to the JSON '{ "rows": "selection.rows" }'
    And I tick the checkbox of the table row "INV-1001"
    Then the table says 1 row is selected
    And the echo widget at "selection.selected" shows "[]"
    When I press the tool "Mark as paid" of the table
    Then the table row "INV-1001" shows a "success" tag "Paid" for "status"
    And the echo widget at "selection.last" shows '"Marked INV-1001 as paid"'

  # ------------------------------ every table kind ------------------------------

  Scenario: The infinite list selects rows too — the header's checkbox takes every row it holds
    Given I open the "infinite-list" page
    And the server has had time to answer
    When I edit the state JSON setting "viewModels.widgets.infinite-list.table.default.rowSelection" to "multiple"
    And I edit the state JSON setting "viewModels.widgets.infinite-list.table.default.inputs.selectedKeys" to "infinite-list.selected"
    And the server has had time to answer
    Then the table has a checkbox on every row
    When I tick the checkbox of the table row "123457"
    Then the table says 1 row is selected
    And the state editor "page" contains '"selected"'
    And the state editor "page" contains '"123457"'
    When I press the checkbox for all rows
    Then the table says 200 rows are selected
    And the checkbox for all rows is ticked

  Scenario: What a windowed list selected stays selected when the list moves on and drops those rows
    Given I open the "infinite-list" page
    And the server has had time to answer
    When I edit the state JSON setting "viewModels.widgets.infinite-list.table.default.rowSelection" to "multiple"
    And the server has had time to answer
    And I tick the checkbox of the table row "123457"
    And I tick the checkbox of the table row "123459"
    # Three batches are kept: with the fourth the first two hundred rows — the two selected among them — leave the store.
    And I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I scroll the infinite table to row 300
    Then the list holds the rows 1 to 600
    When I scroll the infinite table to row 450
    Then the list holds the rows 201 to 800
    And the table says "2 selected (2 not shown)"
    # None of the rows held now is selected: the header's checkbox says so.
    And the checkbox for all rows is unticked

  Scenario: The grid table selects rows and acts on them as the other tables do
    Given I open the "ag-grid" page
    And the server has had time to answer
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.rowSelection" to "multiple"
    And I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.toolbar" to the JSON '[{ "name": "button", "params": { "id": "archive", "label": "Archive", "needsSelection": true } }]'
    And the server has had time to answer
    And I expand the "events" panel
    Then the table has a checkbox on every row
    And the tool "Archive" of the table waits for rows to be selected
    When I tick the checkbox of the table row "123457"
    And I tick the checkbox of the table row "123458"
    Then the table says 2 rows are selected
    And the table row "123457" is marked as selected
    When I press the tool "Archive" of the table
    Then the event log shows widget "ag-grid-table" event "toolbar-action" with "archive" in its payload
    And the event log shows widget "ag-grid-table" event "toolbar-action" with "123458" in its payload
    When I clear the selection of the table
    Then the table rows "" have their checkboxes ticked

  Scenario: A table added in the builder selects rows when its form says so
    Given I open the "builder" page
    And the store holds at "demo.rows":
      """
      [{ "id": "a", "name": "First" }, { "id": "b", "name": "Second" }, { "id": "c", "name": "Third" }]
      """
    When I choose the "antd-table" widget
    And I set the "input" port "rows" to "demo.rows"
    And I set the "input" port "selectedKeys" to "demo.checked"
    And I set the setting "rowSelection" to "multiple"
    And I add the widget
    Then the table has a checkbox on every row
    When I tick the checkbox of the table row "b"
    And I tick the checkbox of the table row "c"
    Then the table says 2 rows are selected
    And the state JSON contains '"checked"'
