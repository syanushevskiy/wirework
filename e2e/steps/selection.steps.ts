/**
 * ROW SELECTION and the standard buttons of a table (doc/ADR/0031-row-selection-and-bulk-actions.md): the checkbox at
 * the start of every row and the one in the header, what the bar says is selected, a tool of the bar that acts on
 * the rows selected and a button in a row. The steps work on every table kind: a row and its controls are found
 * through support/table.ts.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { confirmQuestion, tip } from "../support/antd";
import { popupMenuItems } from "../support/menu";
import { live } from "../support/page";
import { rowBody, tableRow, tableRows } from "../support/table";

const { When, Then } = createBdd();

/* ------------------------------ the checkboxes ------------------------------ */

/** A row's checkbox, by the name a screen reader hears. */
const rowCheckbox = (page: Page, key: string): Locator =>
  tableRow(page, key).getByRole("checkbox", { name: `Select row ${key}`, exact: true });

/** The header's checkbox: every row the table holds. (antd keeps a hidden copy of a header; a role finds the one seen.) */
const allCheckbox = (page: Page): Locator => live(page).getByRole("checkbox", { name: "Select all rows" });

/** Every row checkbox the table renders. */
const rowCheckboxes = (page: Page): Locator => tableRows(page).getByRole("checkbox", { name: /^Select row / });

/** What the bar says of the selection: a status that is always there, and Clear while a row is selected. */
const selectionNote = (page: Page): Locator => live(page).getByTestId("table-selection");

When("I tick the checkbox of the table row {string}", async ({ page }, key: string) => {
  await expect(rowCheckbox(page, key)).not.toBeChecked();
  await rowCheckbox(page, key).click();
  await expect(rowCheckbox(page, key)).toBeChecked();
});

When("I untick the checkbox of the table row {string}", async ({ page }, key: string) => {
  await expect(rowCheckbox(page, key)).toBeChecked();
  await rowCheckbox(page, key).click();
  await expect(rowCheckbox(page, key)).not.toBeChecked();
});

/** With Shift held: every row from the last one pressed to this one. */
When("I press the checkbox of the table row {string} holding Shift", async ({ page }, key: string) => {
  await rowCheckbox(page, key).click({ modifiers: ["Shift"] });
});

/** By the keyboard: the checkbox takes the focus, Space presses it. */
When("I press Space on the checkbox of the table row {string}", async ({ page }, key: string) => {
  await rowCheckbox(page, key).focus();
  await page.keyboard.press("Space");
});

When("I press the checkbox for all rows", async ({ page }) => {
  await allCheckbox(page).click();
});

/** The rows whose checkboxes are ticked, of the rows the table renders: exactly these ("" = none). */
Then("the table rows {string} have their checkboxes ticked", async ({ page }, keys: string) => {
  const expected = keys === "" ? [] : keys.split(", ");
  await expect
    .poll(() =>
      rowCheckboxes(page).evaluateAll((boxes) =>
        boxes
          .filter((box) => (box as HTMLInputElement).checked)
          .map((box) => (box.getAttribute("aria-label") ?? "").replace("Select row ", "")),
      ),
    )
    .toEqual(expected);
});

Then("the checkbox for all rows is {word}", async ({ page }, state: string) => {
  const held = { ticked: "all", unticked: "none", half: "some" }[state];
  if (held === undefined) throw new Error(`The checkbox for all rows is ticked, unticked or half — not "${state}"`);
  await expect(allCheckbox(page).locator('xpath=ancestor::*[@data-testid="table-select-all"]')).toHaveAttribute(
    "data-held",
    held,
  );
  if (state === "ticked") await expect(allCheckbox(page)).toBeChecked();
  else await expect(allCheckbox(page)).not.toBeChecked();
});

/** Every row has a checkbox, and the header one for them all. */
Then("the table has a checkbox on every row", async ({ page }) => {
  await expect(allCheckbox(page)).toBeVisible();
  const rows = await tableRows(page).count();
  expect(rows).toBeGreaterThan(0);
  await expect(rowCheckboxes(page)).toHaveCount(rows);
});

Then("the table has no row checkboxes", async ({ page }) => {
  await expect(tableRows(page).first()).toBeVisible();
  await expect(allCheckbox(page)).toHaveCount(0);
  await expect(rowCheckboxes(page)).toHaveCount(0);
});

/** A table that holds no row has none to select: the header's checkbox takes no press. */
Then("the checkbox for all rows cannot be pressed", async ({ page }) => {
  await expect(allCheckbox(page)).toBeDisabled();
});

/** A selected row says so beside its checkbox (`data-row-selected`) — the fact its tint is drawn from. */
Then(/^the table row "([^"]*)" is (marked|not marked) as selected$/, async ({ page }, key: string, mark: string) => {
  await expect(tableRow(page, key).getByTestId("table-row-select")).toHaveAttribute(
    "data-row-selected",
    String(mark === "marked"),
  );
});

/* --------------------------- what the bar says --------------------------- */

/** How many rows are selected, in the bar's own words: "3 selected", "2 selected (1 not shown)". */
Then("the table says {string}", async ({ page }, words: string) => {
  await expect(selectionNote(page).getByRole("status")).toHaveText(words);
});

Then("the table says {int} row(s) is/are selected", async ({ page }, count: number) => {
  await expect(selectionNote(page)).toHaveAttribute("data-count", String(count));
  await expect(selectionNote(page).getByRole("status")).toContainText(`${count} selected`);
});

/** Nothing selected: the bar's status is there and says nothing, and there is nothing to clear. */
Then("the table says nothing of a selection", async ({ page }) => {
  await expect(selectionNote(page)).toHaveAttribute("data-count", "0");
  await expect(selectionNote(page).getByRole("status")).toHaveText("");
  await expect(selectionNote(page).getByRole("button", { name: "Clear" })).toHaveCount(0);
});

When("I clear the selection of the table", async ({ page }) => {
  await selectionNote(page).getByRole("button", { name: "Clear" }).click();
  await expect(selectionNote(page)).toHaveAttribute("data-count", "0");
});

/* ---------------------------- the bar's buttons ---------------------------- */

/** A tool of the bar, by its words. */
const tool = (page: Page, label: string): Locator =>
  live(page).getByTestId("table-toolbar").getByRole("button", { name: label, exact: true });

/** A bulk action cannot be pressed while no row is selected. */
Then("the tool {string} of the table waits for rows to be selected", async ({ page }, label: string) => {
  await expect(tool(page, label)).toBeDisabled();
});

/** A standard button that waits says what for, in its tip. */
Then("the tool {string} of the table says why it waits: {string}", async ({ page }, label: string, reason: string) => {
  await expect(tool(page, label)).toHaveAttribute("title", reason);
});

Then("the tool {string} of the table can be pressed", async ({ page }, label: string) => {
  await expect(tool(page, label)).toBeEnabled();
});

When("I press the tool {string} of the table", async ({ page }, label: string) => {
  await tool(page, label).click();
});

/** The standard buttons of the bar, by their ids, in order — whatever else the bar holds. */
Then("the table's bar has the buttons {string}", async ({ page }, ids: string) => {
  await expect
    .poll(() =>
      live(page)
        .getByTestId("table-toolbar")
        .getByTestId("table-action-button")
        .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("data-id"))),
    )
    .toEqual(ids === "" ? [] : ids.split(", "));
});

/** A button with a question before it counts: the question, outside the page (`I confirm` / `I cancel` answer it). */
Then("I am asked {string}", async ({ page }, question: string) => {
  await expect(confirmQuestion(page).getByText(question, { exact: true })).toBeVisible();
});

/** A line of the menu a tool opened. */
When("I choose {string} in the menu of the tool", async ({ page }, label: string) => {
  await popupMenuItems(page, label).click();
});

/* ---------------------------- a row's buttons ---------------------------- */

/** A row's standard button, by its words: the place it stands in (what is shown or hidden) and the button itself. */
const rowButton = (page: Page, key: string, label: string): Locator =>
  tableRow(page, key).getByRole("button", { name: label, exact: true });
const rowButtonPlace = (page: Page, key: string, label: string): Locator =>
  tableRow(page, key)
    .getByTestId("table-row-action")
    .filter({ has: page.getByRole("button", { name: label, exact: true }) });

/** A button out of sight is still in the page (hidden by opacity): what shows is its style. */
Then("the table row {string} shows the button {string}", async ({ page }, key: string, label: string) => {
  await expect(rowButtonPlace(page, key, label)).toHaveCSS("opacity", "1");
});

Then("the table row {string} hides the button {string}", async ({ page }, key: string, label: string) => {
  await expect(rowButtonPlace(page, key, label)).toHaveCSS("opacity", "0");
});

When("I press the button {string} of the table row {string}", async ({ page }, label: string, key: string) => {
  await rowBody(page, key).hover();
  await rowButton(page, key, label).click();
});

/** The buttons a row has, by their ids, in order. */
Then("the table row {string} has the buttons {string}", async ({ page }, key: string, ids: string) => {
  await expect
    .poll(() =>
      tableRow(page, key)
        .getByTestId("table-action-button")
        .evaluateAll((buttons) => buttons.map((button) => button.getAttribute("data-id"))),
    )
    .toEqual(ids === "" ? [] : ids.split(", "));
});

/* ---------------------------- a row's three dots ---------------------------- */

/** A row's standard `menu`: its three dots. */
const rowDots = (page: Page, key: string): Locator => tableRow(page, key).getByTestId("table-row-menu-button");

/** The row under the pointer first — its actions come into view —, then the dots. */
When("I rest the pointer on the three dots of the table row {string}", async ({ page }, key: string) => {
  await rowBody(page, key).hover();
  await rowDots(page, key).hover();
});

When("I press the three dots of the table row {string}", async ({ page }, key: string) => {
  await rowBody(page, key).hover();
  await rowDots(page, key).click();
});

Then("the three dots of the table row {string} offer {string}", async ({ page }, key: string, labels: string) => {
  await expect(rowDots(page, key)).toHaveAttribute("data-open", "true");
  await expect(popupMenuItems(page)).toHaveText(labels.split(", "));
});

Then("the three dots of the table row {string} are closed", async ({ page }, key: string) => {
  await expect(rowDots(page, key)).toHaveAttribute("data-open", "false");
  await expect(popupMenuItems(page)).toHaveCount(0);
});

/**
 * The menu opened and one of its lines pressed. A menu closed a moment ago is still on the page while it fades: it
 * is waited out first, or its lines would be taken for this one's.
 */
When("I choose {string} in the three dots of the table row {string}", async ({ page }, label: string, key: string) => {
  await expect(popupMenuItems(page)).toHaveCount(0);
  await rowBody(page, key).hover();
  await rowDots(page, key).click();
  await popupMenuItems(page, label).click();
});

/** What three dots say they are while the pointer rests on them — a row's, or a line's of the column menu. */
Then("the three dots say {string} under the pointer", async ({ page }, words: string) => {
  await expect(tip(page, words)).toBeVisible();
});

/** A press outside every menu: the table's title, which does nothing when pressed. */
When("I press the title of the table", async ({ page }) => {
  await live(page).getByTestId("table-title").click();
});

Then("the table has no row {string}", async ({ page }, key: string) => {
  await expect(tableRow(page, key)).toHaveCount(0);
});
