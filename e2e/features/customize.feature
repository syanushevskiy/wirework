Feature: Customizing a page — one bar, plain words, nothing lost without asking
  Everything a person does to a page's layout is in one bar above it, read
  left to right: the VIEW shown, with its kind ("Shared", "Personal" or a
  role's), WHO the page is customized for ("Only me", "Everyone" or a role)
  and Edit layout; what is done with the view is a menu behind three dots,
  the page as a file in that menu's "Admin" submenu. While the layout is
  edited, a banner under the bar says what is edited, for whom and how many
  changes are unsaved, with Save and Discard. A view's actions open dialogs;
  what succeeded is confirmed in a toast; changes are never thrown away
  without asking; an action that cannot be used says why.

  Scenario: The bar says which view is shown, whose it is, and who the page is customized for
    Given I open the "settings" page
    Then the page uses the "default" view, which is "Shared"
    And the edit target is "Only me"
    And the page can be edited
    And customizing for "Only me" is explained as "Your own layout — nobody else sees it"
    And customizing for "Everyone" is explained as "The shared page everybody starts from"

  Scenario: One menu behind three dots holds the view's actions — and, for an administrator, the page's file under "Admin"
    Given I open the "settings" page
    Then the actions of the view are behind three dots, named "More actions"
    # The demo's person is a QA: no "Admin" for them.
    And the actions of the view have no "Admin" submenu
    When I sign in as "admin"
    Then the actions of the view are behind three dots, named "More actions"
    And the "Admin" submenu of the actions offers "Export full page…, Import full page…, Export AI instructions…"

  Scenario: The edit banner says what is edited and for whom, and counts the unsaved changes
    Given I open the "settings" page
    When I edit the page
    Then the edit banner says "Editing “default” Shared · seen by Only me"
    # The view is the team's: saving keeps the changes as a view of the person's own — the banner says so first.
    And the edit banner says "Saving keeps your changes as a new view of its own"
    And the edit banner holds the keyboard's focus
    And the edit banner counts no changes
    And the save button reads "Done"
    When I remove the cell "echo-demo"
    Then the edit banner counts unsaved changes
    And the save button reads "Save changes"
    When I save the page
    Then there is no edit banner
    And Edit layout holds the keyboard's focus
    And the page uses the "my-own" view, which is "Personal"

  Scenario: Editing a view of my own says nothing of a copy — saving changes it in place
    Given I open the "settings" page
    When I save the view as "mine-to-change"
    And I edit the page
    Then the edit banner says "Editing “mine-to-change” Personal · seen by Only me"
    And the edit banner says nothing of a copy

  Scenario: Leaving the page by the menu with unsaved changes asks first, and staying keeps them
    Given I open the "settings" page
    When I edit the page
    And I remove the cell "echo-demo"
    And I press "pagination" in the menu
    Then I am asked to discard the unsaved changes
    When I keep editing
    Then the "settings" page is shown
    And the edit banner counts unsaved changes
    When I press "pagination" in the menu
    And I discard the changes
    Then the "pagination" page is shown

  Scenario: Signing in as somebody else with unsaved changes asks first
    Given I open the "settings" page
    When I edit the page
    And I remove the cell "echo-demo"
    And I try to sign in as "admin"
    Then I am asked to discard the unsaved changes
    When I keep editing
    Then the edit banner counts unsaved changes
    And the page has 11 cells

  Scenario: Importing a view or deleting one while changes are unsaved says so before anything is lost
    Given I open the "settings" page
    When I save the view as "doomed"
    And I edit the page
    And I remove the cell "echo-demo"
    And I start importing a view
    Then I am asked to discard the unsaved changes
    When I keep editing
    And I start deleting the view
    Then the delete dialog says the unsaved changes are discarded too
    When I keep the view
    Then the edit banner counts unsaved changes

  Scenario: "Discard changes" before importing a view means it — the edit ends at once, whatever the dialog does next
    Given I open the "settings" page
    When I edit the page
    And I remove the cell "echo-demo"
    And I start importing a view
    And I discard the changes
    Then there is no edit banner
    And the page has 12 cells
    When I press Escape in the import dialog
    Then the view panel is closed
    And there is no edit banner

  Scenario: In a dialog Enter saves and Escape cancels
    Given I open the "settings" page
    When I start saving the view as a new one
    And I type the name "by-keyboard" and press Enter
    Then a toast confirms "Saved the view “by-keyboard”"
    And the page uses the "by-keyboard" view, which is "Personal"
    When I start saving the view as a new one
    And I press Escape in the dialog
    Then the view panel is closed
    And the page uses the "by-keyboard" view, which is "Personal"

  Scenario: Somebody who may not edit is shown the page AS an audience, not told they customize it
    Given I open the "settings" page
    When the server has had time to answer
    Then the audience list is labelled "Customizing for"
    When the store holds at "app.permissions":
      """
      { "editPages": false }
      """
    Then the audience list is labelled "Showing as"
    And the page cannot be edited because "Your permissions do not include editing pages"

  Scenario: Discarding unsaved changes asks first, and "Keep editing" keeps them
    Given I open the "settings" page
    When I edit the page
    And I remove the cell "echo-demo"
    And I press Discard in the edit banner
    Then I am asked to discard the unsaved changes
    When I keep editing
    Then the edit banner counts unsaved changes
    And the page has 11 cells
    When I press Discard in the edit banner
    And I discard the changes
    Then there is no edit banner
    And the page has 12 cells

  Scenario: Choosing another audience while changes are unsaved asks before they are lost
    Given I open the "settings" page
    When I edit the page
    And I remove the cell "echo-demo"
    And I try to customize for "Everyone"
    Then I am asked to discard the unsaved changes
    When I keep editing
    Then the edit target is "Only me"
    And the edit banner counts unsaved changes
    When I try to customize for "Everyone"
    And I discard the changes
    Then the edit target is "Everyone"
    And there is no edit banner

  Scenario: Choosing another view while changes are unsaved asks too
    Given I open the "settings" page
    When I edit the page
    And I remove the cell "echo-demo"
    And I pick the view "compact" in the list
    Then I am asked to discard the unsaved changes
    When I discard the changes
    Then the page uses the "compact" view, which is "Shared"
    And there is no edit banner

  Scenario: Saving, renaming and deleting a view are each confirmed in a toast
    Given I open the "settings" page
    When I save the view as "tight"
    Then a toast confirms "Saved the view “tight”"
    And the page uses the "tight" view, which is "Personal"
    When I rename the view to "snug"
    Then a toast confirms "Renamed the view to “snug”"
    When I delete the view
    Then a toast confirms "Deleted the view “snug”"
    And the page uses the "default" view, which is "Shared"

  Scenario: Deleting a view asks first, naming it, and "Keep it" keeps it
    Given I open the "settings" page
    When I save the view as "precious"
    And I start deleting the view
    Then the delete dialog names "precious" and says it cannot be undone
    When I keep the view
    Then the page uses the "precious" view, which is "Personal"

  Scenario: Save as says who the new view will be for
    Given I open the "settings" page
    When I start saving the view as a new one
    Then the dialog says the new view is saved for "Only me"
    And the name offered is "default-copy"

  Scenario: A shared view can be downloaded as a file named after the page and the view
    Given I open the "settings" page
    When I share the view
    And I download the shared view
    Then the downloaded view file is "settings.default.view.json" and holds the view "default"

  Scenario: An action that cannot be used says why, under its name in the menu
    Given I open the "settings" page
    # The shown view is the team's: a person customizing for themselves cannot rename or delete it.
    Then the view action "Rename" is locked: "Only views made for this audience can be renamed or deleted"
    And the view action "Delete" is locked: "Only views made for this audience can be renamed or deleted"

  Scenario: A view name refused is said under the field, and the dialog stays for another try
    Given I open the "settings" page
    When I save the view as "compact"
    Then the view panel says 'There is already a view named "compact"'
    And the view name field is marked invalid
    When I save the view as "compact-too"
    Then the view panel is closed
    And a toast confirms "Saved the view “compact-too”"

  Scenario: Importing a page file says what it holds before it replaces anything, and says plainly that it replaces the shared page
    Given I open the "settings" page
    And I sign in as "admin"
    When I export the page
    And I keep the exported page
    And I open the import dialog
    Then the import button reads "Replace the shared page"
    And the import button is not offered yet
    When I paste the kept page into the import dialog
    Then the import panel says the file holds "Views: default, compact"
    And the import button is offered as a destructive action
