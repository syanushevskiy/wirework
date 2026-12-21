Feature: AI instructions — what an administrator hands to an AI assistant to have a page changed
  "Export AI instructions…" in the Admin submenu gives one text: how a page
  works, the rules, the recipes of the page's widgets, what this application
  has — every name read from its registries — and the page as it is now. An
  assistant answers with the page file, changed; the administrator brings it
  back under "Import full page…", which checks it like any file from
  somebody else. (doc/ADR/0032-ai-instructions.md)

  Scenario: The instructions for a page say how a page works, what its widgets take, and hold the page itself
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    When I export the AI instructions
    Then the AI instructions contain "# Changing a Wirework page — instructions for an AI agent"
    And the AI instructions contain "## Rules"
    # What an author must get exactly right comes from the registries: the table's own words for its setting.
    And the AI instructions contain "### `antd-table` — kind `table`"
    And the AI instructions contain '- `rowSelection` — one of "none" | "multiple", default "none"'
    And the AI instructions contain "- `selection/act-on-selected` — Do what a tool of the invoices' bar says"
    And the AI instructions contain "- `selection-remind` — A menu “Remind…”"
    # And the page as it is now, whole.
    And the AI instructions contain "## The page to change: `selection`"
    And the AI instructions contain '"widgets.selection.table"'
    And the AI instructions contain '"kind": "wirework-page"'

  Scenario: The instructions carry the recipes of the widgets the page has, and say how the answer comes back
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    When I export the AI instructions
    Then the AI instructions contain "### Let rows be selected with checkboxes"
    And the AI instructions contain "### Add a bulk action — a button above the table that acts on the rows selected"
    And the AI instructions contain "### Add a button to every row — an actions column"
    And the AI instructions contain "## How your answer is used"
    And the AI instructions contain "⋯ → Admin → Import full page…"
    When I close the AI instructions
    # A page without a table gets no table recipe.
    And I switch to the "roles" page
    And I export the AI instructions
    Then the AI instructions contain "## The page to change: `roles`"
    And the AI instructions do not contain "### Let rows be selected with checkboxes"

  Scenario: Only the page's own widgets are described in full, until every widget is asked for
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    When I export the AI instructions
    Then the AI instructions contain "### Widgets this page uses"
    And the AI instructions contain "### Other widgets"
    And the AI instructions contain "- `antd-card` — "
    And the AI instructions do not contain "### `antd-card`"
    When I ask the AI instructions to describe every widget
    Then the AI instructions contain "### `antd-card` — kind `card`"
    And the AI instructions do not contain "### Other widgets"

  Scenario: The instructions are downloaded as a Markdown file named after the page
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    When I export the AI instructions
    And I download the AI instructions
    Then the downloaded instructions are "selection.ai-instructions.md" and begin "# Changing a Wirework page"

  Scenario: The instructions are an administrator's, and locked without the editing permission
    Given I open the "selection" page
    And the server has had time to answer
    # The demo's person is a QA: no "Admin" under the view's actions, so no instructions either.
    Then the actions of the view have no "Admin" submenu
    When I sign in as "admin"
    And the server has had time to answer
    And the store holds at "app.permissions":
      """
      { "editPages": false }
      """
    Then the AI instructions cannot be exported

  Scenario: What an assistant answers comes back under Import — a title changed is the page's title
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    Then the table is titled "Invoices"
    When I export the AI instructions
    And an assistant answers the AI instructions with the page, '"title": "Invoices"' changed to '"title": "Bills"'
    And I try to import the kept page
    Then the import panel says the file holds "Views: default"
    When I import the page
    Then the table is titled "Bills"
    And the table has 12 rows

  Scenario: An assistant that follows a recipe changes what the table does — here, no row is selected any more
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    Then the table has a checkbox on every row
    When I export the AI instructions
    And an assistant answers the AI instructions with the page, '"rowSelection": "multiple"' changed to '"rowSelection": "none"'
    And I try to import the kept page
    And I import the page
    Then the table has no row checkboxes
    And the table row "INV-1003" has the buttons "mark-paid, remove"

  Scenario: An answer that names what the application does not have is refused, and nothing changes
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    When I export the AI instructions
    And an assistant answers the AI instructions with the page, '"rowSelection": "multiple"' changed to '"rowSelection": "several"'
    And I try to import the kept page
    Then the import is refused: "the page would not work"

  Scenario: An answer that calls an action nobody registered is refused by its name
    Given I open the "selection" page
    And I sign in as "admin"
    And the server has had time to answer
    When I export the AI instructions
    And an assistant answers the AI instructions with the page, '"call": "selection/act-on-row"' changed to '"call": "selection/no-such-action"'
    And I try to import the kept page
    Then the import is refused: "selection/no-such-action"

  Scenario: The builder's own page has its instructions too
    Given I open the "builder" page
    When I choose the "antd-label" widget
    And I set the setting "text" to "Hello"
    And I add the widget
    And I export the AI instructions
    Then the AI instructions contain "## The page to change: `builder`"
    And the AI instructions contain "### `antd-label` — kind `label`"
    And the AI instructions contain '"text": "Hello"'
