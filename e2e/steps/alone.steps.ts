/**
 * One widget alone (doc/ADR/0027-one-widget-alone.md): a cell's "Show alone" button at its top-right corner, the
 * bar over the one widget shown, and the ways back — the bar's button, the cell's own, Escape.
 */
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { cell, live } from "../support/page";

const { When, Then } = createBdd();

const focusButton = (page: Page, id: string) => cell(page, id).getByTestId("cell-focus");

/** The cells the page shows at its own level: those inside a container's layout are the container's. */
const ownCells = (page: Page) =>
  live(page).locator('xpath=.//*[@data-testid="cell" and not(ancestor::*[@data-testid="layout"])]');

/** The button's opacity: it is in the DOM at rest, only out of sight — Playwright would call it visible. */
const opacityOf = (page: Page, id: string) =>
  focusButton(page, id).evaluate((element) => Number(getComputedStyle(element).opacity));

When("I show the cell {string} alone", async ({ page }, id: string) => {
  // A real pointer: the button comes into sight — and into the pointer's reach — as the cell is hovered.
  await cell(page, id).hover();
  await focusButton(page, id).click();
});

When("I rest the pointer on {string} in the cell {string}", async ({ page }, title: string, id: string) => {
  await cell(page, id).getByTitle(title, { exact: true }).hover();
});

When("I rest the pointer on an empty part of the cell {string}", async ({ page }, id: string) => {
  // The cell's top-left corner: nothing of the demo's widgets is pressable there.
  await cell(page, id).hover({ position: { x: 1, y: 1 } });
});

When("I show all widgets again", async ({ page }) => {
  await page.getByTestId("alone-exit").click();
});

When("I press the button of the cell {string} that shows it alone", async ({ page }, id: string) => {
  await focusButton(page, id).click();
});

When("I go to the button that shows the cell {string} alone with the keyboard", async ({ page }, id: string) => {
  await focusButton(page, id).focus();
});

Then("only the cell {string} is shown", async ({ page }, id: string) => {
  await expect(live(page)).toHaveAttribute("data-alone", id);
  await expect(ownCells(page)).toHaveCount(1);
  await expect(ownCells(page).first()).toHaveAttribute("data-cell", id);
});

Then("every widget of the page is shown", async ({ page }) => {
  await expect(live(page)).not.toHaveAttribute("data-alone");
  await expect(page.getByTestId("alone-bar")).toHaveCount(0);
});

Then("the bar over the widget says {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("alone-bar")).toContainText(text);
});

Then("the cell {string} hides its button that shows it alone", async ({ page }, id: string) => {
  await expect.poll(() => opacityOf(page, id)).toBe(0);
});

Then("the cell {string} shows its button that shows it alone", async ({ page }, id: string) => {
  await expect.poll(() => opacityOf(page, id)).toBe(1);
});

Then("the button that shows the cell {string} alone is named {string}", async ({ page }, id: string, name: string) => {
  await expect(focusButton(page, id)).toHaveAccessibleName(name);
});

Then("the bar's {string} holds the keyboard's focus", async ({ page }, name: string) => {
  const exit = page.getByTestId("alone-exit");
  await expect(exit).toHaveAccessibleName(name);
  await expect(exit).toBeFocused();
});

Then("the button that shows the cell {string} alone holds the keyboard's focus", async ({ page }, id: string) => {
  await expect(focusButton(page, id)).toBeFocused();
});

Then("no widget can be shown alone", async ({ page }) => {
  await expect(live(page)).toBeVisible();
  await expect(live(page).getByTestId("cell-focus")).toHaveCount(0);
});
