Feature: The grid table as a long list — a slice of the rows, a scale and pages under it, and how tall it is
  The grid lists the archive as the Infinite List page does: the server is
  asked for two hundred rows at a time — the next two hundred AHEAD OF TIME
  —, the store keeps at most six hundred, and the grid renders the rows
  around its view; a place whose rows are not held is blank until they come.
  The server does not count its rows: the line under the grid says "200+
  rows" until the list's end is reached. A scale and a pagination under the
  grid say where it stands and send it anywhere. And the grid is as tall as
  the page says: it fills the window down to the room the page keeps under
  it, fills its layout cell, is exactly its height, or as tall as its rows.

  Scenario: Nothing is shown until the server answers
    Given the server is slow to answer
    And I open the "ag-grid" page
    Then the cell "table-grid" is loading
    When the server has had time to answer
    Then the list holds the rows 1 to 200
    And the infinite table shows "200+ rows"
    And the list stands at row 1 of at least 200
    And the list's end is not known

  Scenario: The next two hundred rows are fetched ahead of time, and the farthest rows are let go
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    # Past three quarters of the rows held: the next batch is asked for while the rows in view are still there.
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    And the infinite table shows "400+ rows"
    And the infinite table renders only a window of its rows
    When I scroll the infinite table to row 300
    Then the list holds the rows 1 to 600
    # Three batches are kept: with the fourth the first two hundred rows leave the store.
    When I scroll the infinite table to row 450
    Then the list holds the rows 201 to 800
    # And back: before the first quarter of the rows held, the batch before them is fetched, the last one let go.
    When I scroll the infinite table to row 340
    Then the list holds the rows 1 to 600
    And the list stands at row 340 of at least 800
    And the infinite table shows "800+ rows"

  Scenario: The page says when the next rows are asked for — a hundred rows before the end of the ones held
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.fetchAhead" to 100
    # Row 60 in view leaves more than a hundred rows held beyond the rows around it: nothing is asked for yet.
    And I scroll the infinite table to row 60
    And the server has had time to answer
    Then the list holds the rows 1 to 200
    # At row 95 no more than a hundred are left — long before the three quarters the list would wait for itself.
    When I scroll the infinite table to row 95
    Then the list holds the rows 1 to 400

  Scenario: A grid added in the builder loads and grows by itself — a list that appends what it fetches
    Given I open the "builder" page
    When I choose the "ag-grid-table" widget
    And I set the setting "height" to "200"
    And I set the reaction for "load" to call "table-view/load"
    # The widget's ports are bound to builder.gridTable.* (its suggested paths): the loader fills that root.
    And I set the action parameter "url" for "load" to "/api/v1/view/runs"
    And I set the action parameter "into" for "load" to "builder.gridTable"
    And I set the action parameter "pageSize" for "load" to "10"
    And I set the reaction for "more" to call "table-view/load"
    And I set the action parameter "into" for "more" to "builder.gridTable"
    And I click the action parameter "more" for "more"
    And I add the widget
    Then the table has 10 rows
    And the infinite table shows "10 of 23"
    And the table has the columns "#, Name, Reference, Inbound, Status"
    # Its end in view asks for the rows after the ones held, and they are APPENDED.
    When I scroll the infinite table to its end
    Then the list holds 20 rows
    And the infinite table shows "20 of 23"
    When I scroll the infinite table to its end
    Then the list holds 23 rows
    And the infinite table shows "23 of 23"
    And the infinite table renders only a window of its rows
    # The first rows are the ones loaded first: back at the top they are shown.
    When I scroll the infinite table to its top
    Then the first table row is "123456"
    And no widget has crashed

  Scenario: The end of the list is where the total becomes known
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I scroll the infinite table until the list's end is found
    # The batch after row 3000 came back empty: the last six hundred rows are held, and the list is counted.
    Then the list's end is known
    And the infinite table shows "3000 rows"
    And the list holds the rows 2401 to 3000
    When I scroll the infinite table to its end
    Then the last table row is "126455"
    And the list stands at about 100 percent
    And the infinite table renders only a window of its rows
    # Scrolling out of the slice replaces it — and what was learned stays.
    When I scroll the infinite table to its top
    Then the list holds the rows 1 to 200
    And the list stands at row 1 of 3000
    And the first table row is "123456"
    # Fifteen pages of two hundred: more than fit, so the pages offer a jump of five at once.
    And the list stands on page 1 of "15"
    When I go five pages on in the list
    Then the list stands on page 6 of "15"
    And the list holds a slice around row 1001

  Scenario: Where the list is sent before its rows have come, every place says that its row is loading
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I scroll the infinite table until the list's end is found
    And the server becomes slow to answer
    And I move the list position to 40 percent
    Then the infinite table is loading
    And the rows on their way say "Loading…"
    When the server has had time to answer
    Then the list holds a slice around row 1200
    And no row of the table is on its way
    And the row the list stands at is shown, counting from "123456"

  Scenario: What a row on its way says is the page's to choose — or nothing
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.loadingText" to "Fetching the runs…"
    And I scroll the infinite table until the list's end is found
    And the server becomes slow to answer
    And I move the list position to 40 percent
    Then the rows on their way say "Fetching the runs…"
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.loadingText" to ""
    Then the rows on their way say nothing
    And the infinite table is loading

  Scenario: Moving the scale jumps the list, which asks for the slice there
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I scroll the infinite table until the list's end is found
    And I move the list position to 40 percent
    Then the list stands at about 40 percent
    And the list holds a slice around row 1200
    And the row the list stands at is shown, counting from "123456"
    And the infinite table renders only a window of its rows
    And no widget has crashed

  Scenario: A filter that leaves a few rows is counted at once, and the unfiltered list is open again
    Given I open the "ag-grid" page
    Then the infinite table shows "200+ rows"
    When I filter the "Started" column from "2026-10-01 00:00" to "2026-10-10 23:59"
    Then the infinite table shows "10 rows"
    And the table has 10 rows
    And the list stands at row 1 of 10
    And the list's end is known
    When I clear the period of the "Started" column
    Then the infinite table shows "200+ rows"
    And the list stands at row 1 of at least 200
    And the list's end is not known

  Scenario: While the list's end is not known, Next goes past the last page known
    Given I open the "ag-grid" page
    Then the list stands on page 1 of "1+"
    # Two hundred rows are known — one page. Next sends the list to their end, where it asks for more, and on to
    # the next page's first row once they are there.
    When I go to the next page of the list
    Then the list stands on page 2
    And the list holds a slice around row 201
    And the row the list stands at is shown, counting from "123456"
    And no widget has crashed

  Scenario: The list's pages follow it as it scrolls, and a page chosen sends it there
    Given I open the "ag-grid" page
    Then the list stands on page 1 of "1+"
    When I scroll the infinite table to row 150
    Then the list holds the rows 1 to 400
    When I scroll the infinite table to row 300
    Then the list holds the rows 1 to 600
    # Row 300 is in the second two hundred; six hundred rows are known, and the list goes on.
    And the list stands on page 2 of "3+"
    When I go to page 1 of the list
    Then the list stands at row 1 of at least 600
    And the list stands on page 1 of "3+"
    And the first table row is "123456"
    When I go to page 3 of the list
    Then the list holds a slice around row 401
    And the row the list stands at is shown, counting from "123456"
    And no widget has crashed

  Scenario: In a short window the grid keeps its least height
    Given I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the infinite table's list is 320 pixels tall

  Scenario: In a tall window the grid reaches down to the bottom, and the scale under it stays in view
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the infinite table's list is more than 320 pixels tall
    And the infinite table ends 96 pixels above the bottom of the window
    And the list position is in view under the table
    And the infinite table renders only a window of its rows
    # More rows are in view than the eight a list of 320 pixels shows.
    And the list shows more than 8 rows in view

  Scenario: The grid follows the window as it is resized
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the infinite table ends 96 pixels above the bottom of the window
    When the browser window is 1000 pixels tall
    Then the infinite table ends 96 pixels above the bottom of the window
    # Short again: the grid stops at its least height and the page scrolls instead.
    When the browser window is 600 pixels tall
    Then the infinite table's list is 320 pixels tall

  Scenario: A tall grid still gets its next rows — two hundred are too few to fetch ahead, so its end asks
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    And the infinite table's list is more than 320 pixels tall
    When I scroll the infinite table to its end
    Then the list holds the rows 1 to 400
    And the infinite table shows "400+ rows"

  Scenario: On a page the host made one screen tall, a grid in a growing row takes what the other rows leave
    Given the browser window is 1000 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "fill-cell"
    And I edit the state JSON setting "viewModels.pages.ag-grid.default.rows.1.classes" to "flex-1"
    And the host makes the page end 16 pixels above the bottom of the window
    Then the infinite table's list ends where the cell "table-grid" ends
    And the infinite table's list is more than 320 pixels tall
    And the list position is in view under the table
    # The grid scrolls inside itself: two hundred rows are held, a window of them rendered.
    And the infinite table renders only a window of its rows

  Scenario: A grid that fills its cell is its least height where the cell has none
    Given the browser window is 1000 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "fill-cell"
    # The page's rows are as tall as what is in them: the cell gives the grid no height, so the grid is its own.
    Then the infinite table's list is 320 pixels tall

  Scenario: A fixed grid is exactly its height, whatever the window and its rows
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "fixed"
    Then the infinite table's list is 320 pixels tall
    When I search the "Name" column for "suite"
    Then the infinite table shows "1 rows"
    And the infinite table's list is 320 pixels tall

  Scenario: A grid that is as tall as its rows shrinks to the few a filter leaves, and is never taller than its height
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "max"
    Then the infinite table's list is 320 pixels tall
    When I search the "Name" column for "suite"
    Then the infinite table shows "1 rows"
    # One row: the header, room for three rows, the line under them.
    And the infinite table's list is 167 pixels tall

  Scenario: A grid as tall as its rows is as tall as rows of wrapped cells are — none is left to scroll to
    Given the browser window is 1200 pixels tall
    And I open the "ag-grid" page
    Then the list holds the rows 1 to 200
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.heightMode" to "max"
    And I type "REF5945673" into the "Reference" filter above the table
    Then the infinite table shows "4 rows"
    # Four rows of one line: the header, four rows, the line under them.
    And the infinite table's list is 199 pixels tall
    When I edit the state JSON setting "viewModels.widgets.ag-grid.table.default.wrapCells" to the JSON 'true'
    # "2026-11-02 09:00" takes two lines in its column: the rows are taller, and so is the list.
    Then the table row "123457" is more than 32 pixels tall
    And the infinite table's list is more than 199 pixels tall
    And the infinite table shows all its rows without scrolling
