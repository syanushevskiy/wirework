Feature: A layout library is loaded only by the pages laid out with it
  FlexLayout and gridstack are libraries of their own size, and most pages use
  neither. What a page says about its layout is read, checked and edited without
  them; the library itself comes with the first page that is laid out with it.
  Until it is there the page shows a quiet block where each widget will stand,
  and a library that does not arrive is that one page's problem.

  Scenario: A page asks for the library that lays it out, and for no other
    Given I open the "settings" page
    When the server has had time to answer
    Then the library of the "flexlayout" engine was not loaded
    And the library of the "gridstack" engine was not loaded
    When I switch to the "roles" page
    And the server has had time to answer
    Then the library of the "flexlayout" engine was not loaded
    When I switch to the "flexlayout" page
    Then the page is laid out
    And the library of the "flexlayout" engine was loaded once
    And the library of the "gridstack" engine was not loaded

  Scenario: Until the library is there, the page shows where its widgets will stand
    Given the library of the "flexlayout" engine is long on its way
    And I open the "flexlayout" page
    Then the page waits for its layout, with 3 places
    # The widgets are not there yet, and nothing asks for data on their behalf.
    And the page has 0 cells
    When the library of the "flexlayout" engine arrives
    Then the page is laid out
    And what is laid out stands where its places were
    And the page has 3 cells
    And no widget has crashed

  Scenario: Coming back to the page does not load the library a second time
    Given I open the "flexlayout" page
    Then the page is laid out
    When I switch to the "settings" page
    And I switch to the "flexlayout" page
    Then the page is laid out
    And the library of the "flexlayout" engine was loaded once

  Scenario: A library that does not arrive is that page's problem, and can be asked for again
    Given the code of the widgets cannot be fetched
    And I open the "flexlayout" page
    Then the page says "The layout could not be loaded." and to reload the page if loading it again does not help
    When the code of the widgets can be fetched again
    And I load the layout again
    Then the page is laid out
    And the page has 3 cells
    And the library of the "flexlayout" engine was loaded once

  Scenario: The other pages go on without it, and coming back asks for it again by itself
    Given the code of the widgets cannot be fetched
    And I open the "flexlayout" page
    Then the page says "The layout could not be loaded." and to reload the page if loading it again does not help
    When I switch to the "settings" page
    Then the page is laid out
    And the page has 12 cells
    When the code of the widgets can be fetched again
    And I switch to the "flexlayout" page
    Then the page is laid out
    And the page has 3 cells

  Scenario: An edit may begin before the library is there
    Given the library of the "flexlayout" engine is long on its way
    And I open the "flexlayout" page
    When I edit the page
    Then the page mode is "editing"
    And the page waits for its layout, with 3 places
    When the library of the "flexlayout" engine arrives
    Then the page is laid out
    When I pull the line between the panes 120 pixels to the right
    Then there are at least 1 pending change
    When I save the page
    Then the page mode is "view"
    And the page has 3 cells

  Scenario: Widgets are added to a layout whose library is on its way
    Given the library of the "gridstack" engine is long on its way
    And I open the "builder" page
    When I select the "gridstack" layout engine
    And I choose the "antd-label" widget
    And I set the setting "text" to "first"
    And I add the widget
    And I choose the "antd-label" widget
    And I set the setting "text" to "second"
    And I add the widget
    Then the page waits for its layout, with 2 places
    And the engine is locked as "gridstack"
    When the library of the "gridstack" engine arrives
    Then the page is laid out
    And what is laid out stands where its places were
    And the cell "custom-1" reads "first"
    And the cell "custom-2" is placed at x 0 y 2 w 12 h 2
