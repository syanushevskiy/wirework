Feature: The grid table's cells are selected, copied and exported, and its rows have their star
  AG Grid's community edition has no range selection, no context menu and
  no clipboard: in the grid table they are the tables' own. A click selects
  a cell — outlined, with a small square at its bottom-right corner —, a
  drag from it, a drag of that square or a Shift+click a RECTANGLE of cells.
  A right click opens the menu: Copy, Copy with headers, Export as CSV. A
  tag copies its text, a link cell the address it leads to; Ctrl/Cmd+C
  copies too. And the row actions stand at the start of a row as in the
  tables: the star shows under the pointer and marks the run a favourite.

  Scenario: A click selects a cell, a drag a rectangle, and the menu copies it with its headers
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the table has no cells selected
    When I select the cell "inbound" of the table row "123456"
    Then the table has the cells "1-4/1-4" selected
    And the cell "inbound" of the table row "123456" carries the selection's corner
    When I select the cells from "name" of the table row "123456" to "state" of the table row "123457"
    Then the table has the cells "1-2/2-5" selected
    And the cell "state" of the table row "123457" carries the selection's corner
    When I open the cell menu on "inbound" of the table row "123457"
    Then the cell menu offers "Copy, Copy with headers, Export as CSV"
    # The selection stands: the right click was inside it. Name is a link — its address is what is copied.
    When I choose "Copy with headers" in the cell menu
    Then the table copied the cells:
      """
      Name | Reference | Inbound | Status
      {origin}/demo/runs/123456 | REF55456735 | IND539363 | Failed
      {origin}/demo/runs/123457 | REF59456736 | IND557328 | Success
      """
    And the table has the cells "1-2/2-5" selected
    # The page is told what was copied: two rows of four cells, with their headers.
    When I expand the "events" panel
    Then the event log shows widget "ag-grid-table" event "cells-copied" with '"rows":2,"columns":4,"headers":true' in its payload

  Scenario: Shift+click and the corner's square reach further, the keyboard copies, Escape lets go
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I select the cell "inbound" of the table row "123456"
    And I extend the selection to "state" of the table row "123457"
    Then the table has the cells "1-4/2-5" selected
    When I copy the selected cells with the keyboard
    Then the table copied the cells:
      """
      IND539363 | Failed
      IND557328 | Success
      """
    When I drag the corner of the selection to "state" of the table row "123459"
    Then the table has the cells "1-4/4-5" selected
    # A right click outside the selection selects that cell: the menu is about what is under the pointer.
    When I open the cell menu on "reference" of the table row "123456"
    Then the table has the cells "1-3/1-3" selected
    When I choose "Copy" in the cell menu
    Then the table copied "REF55456735"
    When I let the selection go with Escape
    Then the table has no cells selected

  Scenario: The selection counts through the whole list — it is where it was when the rows come back
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I select the cell "inbound" of the table row "123457"
    Then the table has the cells "2-4/2-4" selected
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I scroll the infinite table to its top
    Then the table has the cells "2-4/2-4" selected
    And the cell "inbound" of the table row "123457" carries the selection's corner

  Scenario: After the list let its first rows go, the cell selected is still the one pressed
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I scroll the infinite table to row 300
    Then the list holds the rows 1 to 600
    # With the fourth batch the first two hundred rows leave the store: the rows held begin at the list's row 201.
    When I scroll the infinite table to row 450
    Then the list holds the rows 201 to 800
    # Run 123906 is the list's row 451, wherever the rows held begin.
    When I select the cell "id" of the table row "123906"
    Then the table has the cells "451-1/451-1" selected
    When I copy the selected cells with the keyboard
    Then the table copied the cells:
      """
      {origin}/demo/runs/123906
      """

  Scenario: The menu exports the rows the list holds as a CSV file
    Given I open the "ag-grid" page
    And I expand the "events" panel
    Then the list holds the rows 1 to 200
    When I open the cell menu on "inbound" of the table row "123456"
    And I choose "Export as CSV" in the cell menu and keep the file
    Then the event log shows widget "ag-grid-table" event "rows-exported" with payload '{"file":"ag-grid-data.csv","rows":200,"columns":9}'
    # The titles, then the two hundred rows held — not the three thousand the server has.
    Then the exported file is "ag-grid-data.csv" with 201 lines, the first "#,Name,Reference,Inbound,Status,Started,Runner,Branch,Duration"
    # Both # and Name are links to the run: each is exported as the address it leads to.
    And line 2 of the exported file is "{origin}/demo/runs/123456,{origin}/demo/runs/123456,REF55456735,IND539363,Failed,2026-11-01 09:00,qa-1,main,5 min"

  Scenario: A link that keeps its right click opens the browser's own menu, not the table's
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    # The Name column's cell says contextMenu "browser"; the # column's link does not.
    When I right click the link in "name" of the table row "123457"
    Then the right click was left to the browser
    And the table has no cells selected
    # Beside its link the Name cell is the table's, as every cell.
    When I open the cell menu on "name" of the table row "123457"
    Then the table has the cells "2-2/2-2" selected
    When I choose "Copy" in the cell menu
    Then the table copied the cells:
      """
      {origin}/demo/runs/123457
      """
    # A link that does not say so is the table's, as it was.
    When I right click the link in "id" of the table row "123457"
    Then the right click was taken by the table
    And the cell menu offers "Copy, Copy with headers, Export as CSV"
    And the table has the cells "2-1/2-1" selected

  Scenario: A grid whose cells wait for a key, and whose rows are links
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.cellSelectionKey" to "modifier"
    # A plain press selects no cell: it is the row's alone.
    And I select the cell "inbound" of the table row "123457"
    Then the table has no cells selected
    And the state JSON contains '"selected": "123457"'
    # With Command (Ctrl, the Windows key) held it is the cells' alone: the row selected stays the one it was.
    When I select the cell "inbound" of the table row "123458" holding the key that selects cells
    Then the table has the cells "3-4/3-4" selected
    And the state JSON contains '"selected": "123457"'
    When I select the cells from "reference" of the table row "123456" to "inbound" of the table row "123457" holding the key that selects cells
    Then the table has the cells "1-3/2-4" selected
    And the state JSON contains '"selected": "123457"'
    # The row as its link: a plain click on a cell that holds none opens the run.
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.rowLink" to "name"
    And I select the cell "inbound" of the table row "123459"
    Then the address is "/demo/runs/123459"

  Scenario: A grid told not to select cells selects none, and a click still selects the row
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.cellSelection" to the JSON 'false'
    And I click the table row "123457"
    Then the state JSON contains '"selected": "123457"'
    When I open the cell menu on "inbound" of the table row "123457"
    Then the table selects no cells and opens no cell menu

  Scenario: The star shows on the row under the pointer, and only there
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the table row "123456" hides the action "favorite"
    When I hover the table row "123456"
    Then the table row "123456" shows the action "favorite"
    And the table row "123457" hides the action "favorite"
    When I hover the table row "123457"
    Then the table row "123457" shows the action "favorite"
    And the table row "123456" hides the action "favorite"

  Scenario: Pressing the star marks the row as a favourite, and it stays in view
    Given I open the "ag-grid" page
    Then the table row "123456" is not a favorite
    When I use the action "favorite" on the table row "123456"
    Then the table row "123456" is a favorite
    And the state JSON contains '"favorite": true'
    # The pointer elsewhere: a favourite row still says so.
    When I hover the table row "123458"
    Then the table row "123456" shows the action "favorite"
    And the table row "123457" hides the action "favorite"
    # One row was changed where it is held: the list was not asked for again, and the row was not selected.
    And the list holds the rows 1 to 200
    And the state JSON does not contain '"selected"'
    When I use the action "favorite" on the table row "123456"
    Then the table row "123456" is not a favorite
    And no widget has crashed

  Scenario: The mark is the server's: it is there when the rows are let go and fetched again
    Given I open the "ag-grid" page
    When I use the action "favorite" on the table row "123456"
    Then the table row "123456" is a favorite
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I scroll the infinite table to row 300
    Then the list holds the rows 1 to 600
    # With the fourth batch the first two hundred rows leave the store.
    When I scroll the infinite table to row 450
    Then the list holds the rows 201 to 800
    When I scroll the infinite table to its top
    Then the list holds the rows 1 to 200
    And the table row "123456" is a favorite
    And the table row "123457" is not a favorite
