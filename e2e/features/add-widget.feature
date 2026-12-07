Feature: Adding a widget — choose it, set it up, add it, with nothing left to guess
  The builder's card reads top to bottom: 1 · Choose a widget (a catalog of
  live previews under names in plain words), then 2 · Set it up (the chosen
  widget as a card with Change, and the form in plain sections — Settings,
  the data it reads, what happens when it…, when it shows). At the foot,
  Add to page: while it cannot be pressed it says what is still needed; a
  lock is said at the top; an added widget is confirmed in a toast.

  Scenario: Before a widget is chosen, Add says what to do first
    Given I open the "builder" page
    Then adding a widget first needs one to be chosen

  Scenario: The catalog names every widget in plain words
    Given I open the "builder" page
    When I show the widget list
    Then the catalog names "antd-infinite-table" "Infinite table"
    And the catalog names "antd-label" "Label"
    And the catalog names "status-badge" "Status badge"

  Scenario: A chosen widget is shown as step two, and Add says what it still needs
    Given I open the "builder" page
    When I choose the "antd-label" widget
    Then the chosen widget is "Label", "antd-label"
    And adding the widget still needs "the setting “text”"
    When I set the setting "text" to "Hello"
    Then the add widget button is enabled

  Scenario: A required reaction is named as what is still needed
    Given I open the "builder" page
    When I choose the "antd-refresher" widget
    Then adding the widget still needs "what happens on “refresh”"
    When I set the reaction for "refresh" to call "log-event"
    Then the add widget button is enabled

  Scenario: An added widget is confirmed, and the card starts over for the next one
    Given I open the "builder" page
    When I choose the "antd-label" widget
    And I set the setting "text" to "Hello"
    And I add the widget
    Then a toast says "Added “Label” to the page"
    And the page has 1 cell
    And adding a widget first needs one to be chosen

  Scenario: Change opens the catalog again, and another widget takes the chosen one's place
    Given I open the "builder" page
    When I choose the "antd-label" widget
    And I change the chosen widget
    And I choose the "antd-echo" widget
    Then the chosen widget is "Echo", "antd-echo"

  Scenario: Change opens the whole catalog again after a widget was found by a search
    Given I open the "builder" page
    When I search the palette for "label"
    And I choose the "antd-label" widget
    And I change the chosen widget
    Then the widget catalog is open
    And the widget search is empty
    When I choose the "antd-echo" widget
    Then the chosen widget is "Echo", "antd-echo"

  Scenario: The widget editor says what it still needs before it can save
    Given I open the "builder" page
    When I choose the "antd-label" widget
    And I set the setting "text" to "before"
    And I add the widget
    And I edit the page
    And I edit the cell "custom-1"
    And I set the setting "text" to ""
    Then saving the widget still needs "the setting “text”"

  Scenario: While the layout is edited, adding waits — and says so at the top, in words
    Given I open the "builder" page
    When I choose the "antd-label" widget
    And I set the setting "text" to "first"
    And I edit the page
    Then adding widgets waits for the page edit to end
