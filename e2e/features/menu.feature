Feature: The menu — a widget at the edge of the application whose width is the user's
  The playground's menu is the standard menu widget, mounted by the host beside
  its pages. Its edge is a line that is dragged: the menu is as wide as the user
  made it, never wider than its most, and a rail of icons once it is dragged
  narrower than its least. A double click on the line collapses it and opens it
  again. What the user left is kept by the browser, so a reload changes nothing.
  The suite's window is 1520 pixels wide: beside a menu of 240 a page has 1280.

  Scenario: The menu lists the application's pages under their captions and marks the one that is open
    Given I open the "pagination" page
    Then the menu lists "Pagination, Infinite List, AG Grid, Settings, FlexLayout, Roles, Editor, Row selection, AI instructions, Builder"
    And the menu has the captions "Demo app, Tools"
    And the current item of the menu is "pagination"
    And the menu is open, 240 pixels wide
    And the page beside the menu is 1280 pixels wide

  Scenario: An item picked opens its page and becomes the current one
    Given I open the "pagination" page
    When I pick "settings" in the menu
    Then the "settings" page is shown
    And the address is "/demo/settings"
    And the current item of the menu is "settings"
    When I pick "builder" in the menu
    Then the "builder" page is shown
    And the current item of the menu is "builder"

  Scenario: A submenu is closed until it is pressed, and a press on it picks nothing
    Given I open the "pagination" page
    Then the menu has the submenu "run-pages", named "Run pages"
    And the submenu "run-pages" of the menu is closed
    And the item "run-123456" is not to be seen in the menu
    When I open the submenu "run-pages" of the menu
    Then the submenu "run-pages" of the menu lists "Run 123456, Run 123457, Run 123459 (Wirework admins)"
    # Opening it led nowhere: the page and the current item are as they were.
    And the "pagination" page is shown
    And the current item of the menu is "pagination"
    When I close the submenu "run-pages" of the menu
    Then the item "run-123456" is not to be seen in the menu

  Scenario: An item of a submenu is picked like any other, and its submenu stays open
    Given I open the "pagination" page
    When I open the submenu "run-pages" of the menu
    And I pick "run-123457" in the menu
    Then the "run" page is shown
    And the address is "/demo/runs/123457"
    And the current item of the menu is "run-123457"
    And the submenu "run-pages" of the menu is open

  Scenario: A page reached by its address opens the submenu that holds its item
    Given I open the address "/demo/runs/123456"
    Then the "run" page is shown
    And the submenu "run-pages" of the menu is open
    And the current item of the menu is "run-123456"
    # The user may close it all the same.
    When I close the submenu "run-pages" of the menu
    And I pick "settings" in the menu
    Then the current item of the menu is "settings"
    And the submenu "run-pages" of the menu is closed

  Scenario: Collapsed, a submenu is an icon whose items open beside the rail
    Given I open the "pagination" page
    When I double click the edge of the menu
    Then the menu is collapsed to its icons
    When I rest the pointer on the submenu "run-pages" of the menu
    Then beside the menu its submenu shows "Run 123456, Run 123457, Run 123459 (Wirework admins)"
    When I pick "run-123456" beside the menu
    Then the "run" page is shown
    And the address is "/demo/runs/123456"
    And the menu is collapsed to its icons

  Scenario: A submenu inside a submenu opens under it, and its item is picked like any other
    Given I open the "pagination" page
    When I open the submenu "run-pages" of the menu
    Then the menu has the submenu "older-runs", named "Older runs"
    And the submenu "older-runs" of the menu is closed
    And the item "run-123470" is not to be seen in the menu
    When I open the submenu "older-runs" of the menu
    Then the submenu "older-runs" of the menu lists "Run 123470, Run 123471"
    # Opening it led nowhere either.
    And the current item of the menu is "pagination"
    When I pick "run-123471" in the menu
    Then the "run" page is shown
    And the address is "/demo/runs/123471"
    And the current item of the menu is "run-123471"
    And the submenu "run-pages" of the menu is open
    And the submenu "older-runs" of the menu is open

  Scenario: A page reached by its address opens every submenu that leads to its item
    Given I open the address "/demo/runs/123470"
    Then the "run" page is shown
    And the current item of the menu is "run-123470"
    And the submenu "run-pages" of the menu is open
    And the submenu "older-runs" of the menu is open

  Scenario: Collapsed, a submenu inside a submenu opens its items beside the list it is in
    Given I open the "pagination" page
    When I double click the edge of the menu
    Then the menu is collapsed to its icons
    When I rest the pointer on the submenu "run-pages" of the menu
    Then beside the menu its submenu shows "Run 123456, Run 123457, Run 123459 (Wirework admins)"
    When I rest the pointer on the submenu "older-runs" beside the menu
    Then beside that the submenu "older-runs" shows "Run 123470, Run 123471"
    When I pick "run-123470" beside the menu
    Then the "run" page is shown
    And the address is "/demo/runs/123470"
    And the menu is collapsed to its icons

  Scenario: An item the user may not use is shown disabled, and a press on it leads nowhere
    # The demo's person is a QA. The host gives the menu the items of whoever is signed in: one run page is for
    # admins only and is not there at all; another is shown to everybody and may be used by a Wirework admin.
    Given I open the "pagination" page
    When I open the submenu "run-pages" of the menu
    Then the menu has no item "run-123458"
    And the item "run-123459" of the menu is disabled
    And the item "run-123456" of the menu is enabled
    When I press the disabled item "run-123459" of the menu
    Then the "pagination" page is shown
    And the address is "/demo/pagination"
    And the current item of the menu is "pagination"

  Scenario: An admin gets the item a QA does not, and it leads to its page
    Given I open the "pagination" page
    When I sign in as "admin"
    And I open the submenu "run-pages" of the menu
    Then the submenu "run-pages" of the menu lists "Run 123456, Run 123457, Run 123458 (admins), Run 123459 (Wirework admins)"
    # An admin is no Wirework admin: that item is still not theirs to use.
    And the item "run-123459" of the menu is disabled
    When I pick "run-123458" in the menu
    Then the "run" page is shown
    And the address is "/demo/runs/123458"
    And the current item of the menu is "run-123458"

  Scenario: A Wirework admin may use the item that is disabled for everybody else
    Given I open the "pagination" page
    When I sign in as "wirework-admin"
    And I open the submenu "run-pages" of the menu
    Then the item "run-123459" of the menu is enabled
    When I pick "run-123459" in the menu
    Then the address is "/demo/runs/123459"
    And the current item of the menu is "run-123459"

  Scenario: Signing in as somebody with fewer roles takes their items away again
    Given I open the "pagination" page
    When I sign in as "admin"
    And I open the submenu "run-pages" of the menu
    Then the item "run-123458" of the menu is enabled
    When I sign in as "qa"
    Then the menu has no item "run-123458"
    And the submenu "run-pages" of the menu lists "Run 123456, Run 123457, Run 123459 (Wirework admins)"
    # The menu is the user's as before: as wide, and its submenu as they left it.
    And the menu is open, 240 pixels wide

  Scenario: Hiding an item protects nothing — its address still opens, and no item is the current one
    Given I open the address "/demo/runs/123458"
    Then the "run" page is shown
    And the menu has no item "run-123458"
    # The QA's menu does not list this address: nothing in it is the current item, and no submenu opens for it.
    And the menu has no current item
    And the submenu "run-pages" of the menu is closed
    # Signed in as somebody whose menu lists it, the same address is their current item, its submenu open.
    When I sign in as "admin"
    Then the current item of the menu is "run-123458"
    And the submenu "run-pages" of the menu is open

  Scenario: A page the menu does not list leaves no item current
    Given I open the address "/demo/runs/123460"
    Then the "run" page is shown
    And the menu has no current item
    When I pick "roles" in the menu
    Then the current item of the menu is "roles"

  Scenario: At rest the edge is a thin grey line; under the pointer it is blue and shows which ways it goes
    Given I open the "pagination" page
    Then the edge of the menu is a thin grey line
    And the edge of the menu shows no arrows
    When I rest the pointer on the edge of the menu
    Then the edge of the menu is a blue line
    And the edge of the menu shows the arrows "left, line, right"
    When I move the pointer away from the menu
    Then the edge of the menu is a thin grey line
    And the edge of the menu shows no arrows

  Scenario: Dragging the edge makes the menu wider and narrower, and the page takes the rest
    Given I open the "pagination" page
    When I drag the edge of the menu 60 pixels to the right
    Then the menu is open, 300 pixels wide
    And the page beside the menu is 1220 pixels wide
    When I drag the edge of the menu 100 pixels to the left
    Then the menu is open, 200 pixels wide
    And the page beside the menu is 1320 pixels wide
    And the edge of the menu can be moved both ways

  Scenario: The menu follows the pointer while its edge is held, and the edge stays blue
    Given I open the "pagination" page
    # The pointer goes far past the most the menu may be: the menu stops there, and its edge — no longer under the
    # pointer — is still blue, because it is held.
    When I hold the edge of the menu and move it 500 pixels to the right
    Then the menu is open, 400 pixels wide
    And the edge of the menu is a blue line
    And the browser keeps no state of the menu
    When I let the edge of the menu go
    Then the browser keeps the menu's state as '{"width":400,"collapsed":false}'
    And the edge of the menu is a thin grey line

  Scenario: The menu is never wider than its most, and there its edge shows only the way back
    Given I open the "pagination" page
    When I drag the edge of the menu 500 pixels to the right
    Then the menu is open, 400 pixels wide
    And the page beside the menu is 1120 pixels wide
    And the edge of the menu can be moved only narrower
    When I rest the pointer on the edge of the menu
    Then the edge of the menu shows the arrows "left"
    And the edge of the menu says the menu is 400 pixels wide, of 56 to 400

  Scenario: Dragged down to its least the menu is still open, and a little further it hides
    Given I open the "pagination" page
    When I drag the edge of the menu 80 pixels to the left
    Then the menu is open, 160 pixels wide
    And the edge of the menu can be moved both ways
    When I drag the edge of the menu 5 pixels to the left
    Then the menu is collapsed to its icons

  Scenario: Dragged under its least, the menu collapses to its icons and its edge shows only the way out
    Given I open the "pagination" page
    When I drag the edge of the menu 170 pixels to the left
    Then the menu is collapsed to its icons
    And the page beside the menu is 1464 pixels wide
    And the item "settings" of the menu shows only its icon
    And the edge of the menu can be moved only wider
    When I rest the pointer on the edge of the menu
    Then the edge of the menu shows the arrows "right"

  Scenario: A collapsed menu dragged back out opens again
    Given I open the "pagination" page
    When I drag the edge of the menu 170 pixels to the left
    Then the menu is collapsed to its icons
    # A little way out of the rail: open at its least. Further: where the pointer is.
    When I drag the edge of the menu 70 pixels to the right
    Then the menu is open, 160 pixels wide
    When I double click the edge of the menu
    Then the menu is collapsed to its icons
    When I drag the edge of the menu 244 pixels to the right
    Then the menu is open, 300 pixels wide

  Scenario: A double click on the edge collapses the menu, and another opens it at the width it had
    Given I open the "pagination" page
    When I drag the edge of the menu 60 pixels to the right
    Then the menu is open, 300 pixels wide
    When I double click the edge of the menu
    Then the menu is collapsed to its icons
    And the item "pagination" of the menu shows only its icon
    And the item "builder" of the menu shows only its icon
    And the browser keeps the menu's state as '{"width":300,"collapsed":true}'
    When I double click the edge of the menu
    Then the menu is open, 300 pixels wide
    And the browser keeps the menu's state as '{"width":300,"collapsed":false}'

  Scenario: A button at the top of the menu collapses it and opens it again at the width it had
    Given I open the "pagination" page
    Then the toggle button of the menu is named "Collapse Pages"
    And the toggle button of the menu is in sight
    When I drag the edge of the menu 60 pixels to the right
    And I press the toggle button of the menu
    Then the menu is collapsed to its icons
    And the toggle button of the menu is named "Open Pages"
    And the browser keeps the menu's state as '{"width":300,"collapsed":true}'
    When I press the toggle button of the menu
    Then the menu is open, 300 pixels wide
    And the browser keeps the menu's state as '{"width":300,"collapsed":false}'

  Scenario: Collapsed, the toggle button is out of sight until the pointer is over the menu, so it can be pressed again
    Given the browser keeps for the menu '{"width":240,"collapsed":true}'
    And I open the "pagination" page
    Then the menu is collapsed to its icons
    And the toggle button of the menu is out of sight
    When I rest the pointer on the item "settings" of the menu
    Then the toggle button of the menu is in sight
    When I move the pointer away from the menu
    Then the toggle button of the menu is out of sight
    When I press the toggle button of the menu
    Then the menu is open, 240 pixels wide
    And the toggle button of the menu is in sight

  Scenario: The keyboard reaches a collapsed menu's toggle button, which shows while it holds the focus
    Given the browser keeps for the menu '{"width":240,"collapsed":true}'
    And I open the "pagination" page
    Then the toggle button of the menu is out of sight
    When I reach the toggle button of the menu with the keyboard
    Then the toggle button of the menu is in sight
    When I press "Enter" with the keyboard
    Then the menu is open, 240 pixels wide

  Scenario: Collapsed, an item names itself in a tip, is still marked and still opens its page
    Given I open the "pagination" page
    When I double click the edge of the menu
    Then the menu is collapsed to its icons
    And the current item of the menu is "pagination"
    When I rest the pointer on the item "settings" of the menu
    Then the menu's tip reads "Settings"
    When I pick "settings" in the menu
    Then the "settings" page is shown
    And the current item of the menu is "settings"
    And the menu is collapsed to its icons

  Scenario: The width the user chose is still there after a reload
    Given I open the "pagination" page
    When I drag the edge of the menu 100 pixels to the right
    Then the menu is open, 340 pixels wide
    When I reload the page
    Then the menu is open, 340 pixels wide
    And the page beside the menu is 1180 pixels wide

  Scenario: A collapsed menu is collapsed after a reload, and still opens at the width it had
    Given I open the "pagination" page
    When I drag the edge of the menu 40 pixels to the right
    And I double click the edge of the menu
    Then the menu is collapsed to its icons
    When I reload the page
    Then the menu is collapsed to its icons
    When I double click the edge of the menu
    Then the menu is open, 280 pixels wide

  Scenario: The menu is as the user left it on every page of the application
    Given I open the "pagination" page
    When I drag the edge of the menu 80 pixels to the right
    And I pick "settings" in the menu
    Then the "settings" page is shown
    And the menu is open, 320 pixels wide
    When I open the "builder" page
    Then the menu is open, 320 pixels wide

  Scenario: Until the user touches the edge, the browser keeps nothing and the menu is as the application says
    Given I open the "pagination" page
    Then the menu is open, 240 pixels wide
    And the browser keeps no state of the menu
    When I double click the edge of the menu
    Then the browser keeps the menu's state as '{"width":240,"collapsed":true}'

  Scenario: What the browser keeps is read as data — nonsense is no state at all
    Given the browser keeps for the menu "not a state"
    And I open the "pagination" page
    Then the menu is open, 240 pixels wide
    And no widget has crashed

  Scenario: A width kept from other limits is brought inside today's
    Given the browser keeps for the menu '{"width":5000,"collapsed":false}'
    And I open the "pagination" page
    Then the menu is open, 400 pixels wide
    And the edge of the menu can be moved only narrower

  Scenario: A menu the browser kept collapsed appears collapsed, with nothing to wait for
    Given the browser keeps for the menu '{"width":360,"collapsed":true}'
    And I open the "settings" page
    Then the menu is collapsed to its icons
    And the current item of the menu is "settings"
    When I double click the edge of the menu
    Then the menu is open, 360 pixels wide
    # What the user did since is what a reload shows — not what the browser held when the scenario began.
    When I reload the page
    Then the menu is open, 360 pixels wide

  Scenario: The edge is moved by the keyboard — the arrows step it, Enter is the double click
    Given I open the "pagination" page
    When I press "ArrowRight" on the edge of the menu
    Then the menu is open, 256 pixels wide
    And the edge of the menu is a blue line
    When I press "ArrowLeft" on the edge of the menu
    And I press "ArrowLeft" on the edge of the menu
    Then the menu is open, 224 pixels wide
    When I press "Enter" on the edge of the menu
    Then the menu is collapsed to its icons
    # A step wider opens a collapsed menu as a double click would: at the width it had.
    When I press "ArrowRight" on the edge of the menu
    Then the menu is open, 224 pixels wide
    And the browser keeps the menu's state as '{"width":224,"collapsed":false}'
    # At its least, a step narrower hides it.
    When I drag the edge of the menu 64 pixels to the left
    Then the menu is open, 160 pixels wide
    When I press "ArrowLeft" on the edge of the menu
    Then the menu is collapsed to its icons

  Scenario: The menu stays in view, as tall as the window, while the page scrolls under it
    Given I open the "pagination" page
    Then the menu is as tall as the window and at its top
    When I scroll the page down 600 pixels
    Then the menu is as tall as the window and at its top
    And the current item of the menu is "pagination"

  Scenario: An item opened in another tab is the browser's — the page stays where it is
    Given I open the "pagination" page
    When I pick "settings" in the menu for another tab
    Then the other tab shows the address "/demo/settings"
    And the "pagination" page is shown
    And the address is "/demo/pagination"
    And the current item of the menu is "pagination"

  Scenario: The palette offers the menu like any widget
    Given I open the "builder" page
    When I search the palette for "antd-menu"
    Then the palette shows 1 widget preview
    And the preview of "antd-menu" reads "Runs"

  Scenario: A menu added in the builder is a widget of the page — a pick is stored where its port says
    Given I open the "builder" page
    When I choose the "antd-menu" widget
    Then the "input" port "selected" holds "builder.menu.selected"
    And the event "selected" writes "key" back to "builder.menu.selected" by default
    When I add the widget
    Then the page has 1 cell
    And the page's menu is open, 240 pixels wide
    When I pick "second" in the page's menu
    Then the current item of the page's menu is "second"
    And the state JSON contains '"selected": "second"'
    # Its own edge, its own width: the application's menu beside the page is as it was.
    When I drag the edge of the page's menu 60 pixels to the right
    Then the page's menu is open, 300 pixels wide
    And the menu is open, 240 pixels wide
