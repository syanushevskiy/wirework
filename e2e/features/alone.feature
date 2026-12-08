Feature: One widget alone
  Every widget of a page has a small button at its top-right corner that shows it ALONE across the whole page —
  the other widgets hidden — under a bar that names it and offers the way back: "Show all widgets", the widget's
  own button again, or Escape (doc/ADR/0027-one-widget-alone.md). Not while the page is edited.

  Scenario: A widget's button stays out of the way until the widget is under the pointer
    Given I open the "settings" page
    Then the page has 12 cells
    And the cell "card-preferences" hides its button that shows it alone
    And the button that shows the cell "card-preferences" alone is named "Show “card-preferences” alone"
    When I show the cell "card-preferences" alone
    Then only the cell "card-preferences" is shown
    And the bar over the widget says "Showing card-preferences alone — the other widgets are hidden."
    # A container shown alone keeps the layout it holds.
    And the container "card-preferences" holds the cells "input-name, select-page-size, checkbox-auto-refresh, number-refresh-seconds, date-report-day"
    And the bar's "Show all widgets" holds the keyboard's focus
    When I show all widgets again
    Then every widget of the page is shown
    And the page has 12 cells
    # The keyboard is back where it was: on the widget's own button.
    And the button that shows the cell "card-preferences" alone holds the keyboard's focus

  Scenario: The widget's own button and Escape bring every widget back
    Given I open the "settings" page
    When I show the cell "label-main" alone
    Then the cell "label-main" shows its button that shows it alone
    And the button that shows the cell "label-main" alone is named "Show all widgets"
    When I press the button of the cell "label-main" that shows it alone
    Then every widget of the page is shown
    When I show the cell "counter-main" alone
    And I press "Escape" with the keyboard
    Then every widget of the page is shown
    And the page has 12 cells

  Scenario: A table shown alone still shows its rows, and its settings still work
    Given I open the "pagination" page
    And the server has had time to answer
    When I show the cell "table-main" alone
    Then only the cell "table-main" is shown
    And the table has 5 rows
    When I show all widgets again
    And the server has had time to answer
    Then the page has 11 cells
    And the table has 5 rows

  Scenario: The button steps aside where the widget has a control of its own in the corner
    # The pages' Next button sits at the widget's top-right corner, under the "Show alone" button's place.
    Given I open the "infinite-list" page
    And the server has had time to answer
    When I rest the pointer on an empty part of the cell "pages-archive"
    Then the cell "pages-archive" shows its button that shows it alone
    When I rest the pointer on "Next Page" in the cell "pages-archive"
    Then the cell "pages-archive" hides its button that shows it alone
    When I go to page 2 of the list
    # A page is as long as the eight rows in view: two hundred rows known are twenty-five of them, and the list goes on.
    Then the list stands on page 2 of "25+"

  Scenario: The keyboard reaches the button, which comes into sight while it holds the focus
    Given I open the "settings" page
    When I go to the button that shows the cell "label-welcome" alone with the keyboard
    Then the cell "label-welcome" shows its button that shows it alone
    When I press "Enter" with the keyboard
    Then only the cell "label-welcome" is shown

  Scenario: No widget is shown alone while the page is edited, and an edit shows the page whole
    Given I open the "settings" page
    When I show the cell "label-main" alone
    Then only the cell "label-main" is shown
    When I edit the page
    Then every widget of the page is shown
    And the page has 12 cells
    And no widget can be shown alone
