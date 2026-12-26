Feature: The page's structure as text — what Edit layout opens on
  Edit layout shows the page's current structure first: its layout as JSON, in
  an editor where the page was. It is there to read, to copy — for a
  colleague, a ticket, an AI assistant — and to change. "Edit by drag and
  drop" shows the page itself, to drag and resize in as before, with what was
  changed in the text; "Edit as text" leads to the text again. Save changes
  and Discard are the edit's own. A text the page cannot take says why and is
  not saved. (doc/ADR/0033-page-structure-as-text.md)

  Scenario: The button "Edit by drag and drop" leads from the text to dragging, and "Edit as text" to the text again
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I press the button "Edit by drag and drop" in the edit banner
    Then the page is shown to be edited, and not its structure
    When I drag the cell "counter-main" onto the cell "label-main"
    Then the cell "counter-main" is placed at x 0 y 0 w 6 h 2
    And the edit banner counts unsaved changes
    When I press the button "Edit as text" in the edit banner
    Then the page's structure is shown in the page's place

  Scenario: Edit layout opens on the page's structure, and the page to edit is one press away
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    Then the page's structure is shown in the page's place
    And the edit banner holds the keyboard's focus
    And the edit banner counts no changes
    And the structure holds the cell "echo-demo"
    When I go back from the structure to the page
    Then the page is shown to be edited, and not its structure
    And the edit banner counts no changes
    And the edit banner holds the keyboard's focus
    When I save the page
    Then there is no edit banner

  Scenario: What is changed in the text is on the page to drag in, and in the text again after that
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I take the cell "echo-demo" out of the structure
    Then the edit banner counts unsaved changes
    When I go back from the structure to the page
    Then the page has 11 cells
    And the edit banner counts unsaved changes
    When I show the page's structure again
    Then the structure does not hold the cell "echo-demo"

  Scenario: Saved from the text, the change is a view of the person's own
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I take the cell "echo-demo" out of the structure
    And I save the page
    Then the page has 11 cells
    And the page uses the "my-own" view, which is "Personal"

  Scenario: Saved as a new view from the text, the view holds what was changed
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I take the cell "echo-demo" out of the structure
    And I save the view as "without-echo"
    Then the page uses the "without-echo" view, which is "Personal"
    And the page has 11 cells
    And there is no edit banner

  Scenario: Discard asks first, and leaves the page as it was
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I take the cell "echo-demo" out of the structure
    And I cancel the page edit
    Then the page has 12 cells
    When I open the page's structure with Edit layout
    Then the structure holds the cell "echo-demo"

  Scenario: A text that is no JSON says so, is not saved, and is dropped only when I say so
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I write "{ not json" as the structure
    Then the structure's problem says "The text is not valid JSON"
    And the page cannot be saved
    When I go back from the structure to the page
    Then I am asked to discard what I changed in the text
    When I discard the text
    Then the page is shown to be edited, and not its structure
    And the edit banner holds the keyboard's focus
    And the page has 12 cells
    And the edit banner counts no changes

  Scenario: A word the layout has no place for is named, not lost
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I give the cell "echo-demo" the "class" "w-1/2" in the structure
    Then the structure's problem says ".class”, so it would be lost"
    And the page cannot be saved

  Scenario: A tab left without its cell is refused, and so is a layout the library cannot show
    Given I open the "flexlayout" page
    When I open the page's structure with Edit layout
    And I take the cell "card-counter" out of the structure
    Then the structure's problem says "has no cell"
    And the page cannot be saved
    When I put a "nonsense" node into the structure's tree
    Then the structure's problem says "the model is not one FlexLayout can show"
    And the page cannot be saved

  Scenario: Choosing a layout engine with a changed text asks first
    Given I open the "builder" page
    When I open the page's structure with Edit layout
    And I write "{ not json" as the structure
    And I try to select the "flex-rows" layout engine
    Then I am asked to discard the unsaved changes
    When I keep editing
    Then the page's structure is shown in the page's place
    And the page cannot be saved

  Scenario: Leaving the page by the menu with a changed text asks first
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I write "{ not json" as the structure
    And I press "pagination" in the menu
    Then I am asked to discard the unsaved changes
    When I keep editing
    Then the page's structure is shown in the page's place

  Scenario: In my own view the text cannot put another widget over what the page shows
    # doc/ADR/0019-security.md, finding 1: a view of one's own rearranges the page's cells.
    Given I open the "settings" page
    When I open the page's structure with Edit layout
    And I make the cell "echo-demo" a "antd-input" in the structure
    Then the structure's problem says "is not one of this page's"
    And the page cannot be saved

  Scenario: A widget being set up is still there after the structure was shown
    Given I open the "builder" page
    When I choose the "antd-label" widget
    And I set the setting "text" to "first"
    And I open the page's structure with Edit layout
    And I go back from the structure to the page
    And I cancel the page edit
    Then the add widget button is enabled
    When I add the widget
    Then the page has 1 cells
