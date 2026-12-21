Feature: The demo's page "AI instructions" — the application's instructions for an AI agent, to read and to download
  The text `pnpm ai:instructions` writes into `doc/ai/` is in the demo
  itself, for anybody: the page "AI instructions" of the menu shows it drawn
  to be read — headings, lists, code —, lists its sections, and hands it to
  the browser as a file; the catalog as data is a button beside it. The
  running application makes both from what it has registered, so they are
  the build's files to the letter. No page's file is in them: the
  instructions for ONE page are an administrator's, under ⋯ → Admin →
  "Export AI instructions…" (ai-instructions.feature).
  (doc/ADR/0032-ai-instructions.md)

  Scenario: Anybody finds the instructions in the menu and reads them
    # The demo's person is a QA: no administrator.
    Given I open the "pagination" page
    When I switch to the "ai" page
    Then the "ai" page is shown
    And the address is "/demo/ai"
    And the document "AI instructions" shows the heading "Changing a Wirework page — instructions for an AI agent"
    And the document "AI instructions" shows the heading "Rules"
    And the document "AI instructions" reads "Use only what the catalog names"
    # A recipe of the tables' owner, and the catalog: the table's own words for its setting.
    And the document "AI instructions" shows the heading "Let rows be selected with checkboxes"
    And the document "AI instructions" shows the heading "antd-table — kind table"
    And the document "AI instructions" reads 'rowSelection — one of "none" | "multiple", default "none"'
    # The whole text, not a part of it — and drawn: a list is a list, code a block of its own.
    And the document "AI instructions" has more than 50000 characters
    And the document "AI instructions" draws its lists and its code as such

  Scenario: The sections of the text are listed, and each is a jump to it
    Given I open the "ai" page
    Then the document "AI instructions" lists the sections "The page file, Data: the store, Reactions: what happens when a widget is used, Conditions: when a widget shows, Rules, How your answer is used, Recipes, The catalog — what this application has"
    When I jump to the section "Rules" of the document "AI instructions"
    Then the heading "Rules" of the document "AI instructions" is at the top of its text
    # The keyboard's focus goes with the eye: a reader reads on from the heading.
    And the heading "Rules" of the document "AI instructions" holds the keyboard's focus
    When I jump to the section "Recipes" of the document "AI instructions"
    Then the heading "Recipes" of the document "AI instructions" is at the top of its text
    # The text's own box scrolled: the list of sections and the buttons are where the reader had them.
    And the page itself has not scrolled

  Scenario: The instructions are downloaded as a file — the one the build writes, to the letter
    Given I open the "ai" page
    Then the document "AI instructions" has more than 50000 characters
    When I download the document "AI instructions"
    Then the file saved is "wirework.ai-instructions.md" and begins "# Changing a Wirework page — instructions for an AI agent"
    # The file is Markdown as it was written, marks and all — not the page's drawing of it.
    And the file saved holds "### `antd-table` — kind `table`"
    And the file saved is the text of the document "AI instructions"
    # What everybody may read holds no page: one page's file is an administrator's export.
    And the file saved does not hold "## The page to change"
    And the file saved is the repository's "doc/ai/instructions.md"

  Scenario: The catalog is downloaded as data — the one the build writes, to the letter
    Given I open the "ai" page
    When I save a file with the button "Download catalog.json"
    Then the file saved is "wirework.catalog.json" and begins "{"
    And the file saved holds '"type": "antd-table"'
    And the file saved holds '"name": "selection/act-on-selected"'
    And the file saved is the repository's "doc/ai/catalog.json"

  Scenario: The text is copied as it is
    Given I open the "ai" page
    Then the document "AI instructions" has more than 50000 characters
    When I copy the document "AI instructions"
    Then the document "AI instructions" says its text was copied

  Scenario: A copy the browser refuses is said beside the button
    Given I open the "ai" page
    Then the document "AI instructions" has more than 50000 characters
    When I copy the document "AI instructions" in a browser that refuses the clipboard
    Then the document "AI instructions" says its text could not be copied
