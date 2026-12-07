/**
 * The CUSTOMIZE BAR above a page (doc/ADR/0026-customization-ux.md) as the suite drives it: the view's and the page's
 * actions live in menus, what they ask for in dialogs, who the page is for in one list, and an edit's Save and
 * Discard in the banner under the bar. One place, so a step says what a person does, not where it is.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { chooseOption, closeDropdown, dropdown, option } from "./antd";

/** A line of an open action menu, by the test id of what it says. */
const menuLine = (page: Page, testId: string): Locator =>
  page.getByRole("menuitem").filter({ has: page.getByTestId(testId) });

/** Open the view's or the page's action menu and use one of its actions. */
async function pressAction(page: Page, menu: "view-actions" | "page-actions", testId: string): Promise<void> {
  await page.getByTestId(menu).click();
  const line = menuLine(page, testId);
  await expect(line).toBeVisible();
  await expect(line).not.toHaveAttribute("aria-disabled", "true");
  await line.click();
}

export const viewAction = (page: Page, testId: string) => pressAction(page, "view-actions", testId);
export const pageAction = (page: Page, testId: string) => pressAction(page, "page-actions", testId);

/** An action of a menu that cannot be used, and why — said in the line under it. Escape closes the menu again. */
export async function lockedAction(
  page: Page,
  menu: "view-actions" | "page-actions",
  testId: string,
  reason?: RegExp,
): Promise<void> {
  await page.getByTestId(menu).click();
  const line = menuLine(page, testId);
  await expect(line).toHaveAttribute("aria-disabled", "true");
  if (reason !== undefined) await expect(page.getByTestId(`${testId}-reason`)).toHaveText(reason);
  await page.keyboard.press("Escape");
  await expect(line).toBeHidden();
}

/** How many changes the open edit holds; 0 with no edit open. */
async function unsaved(page: Page): Promise<number> {
  const pending = page.getByTestId("pending-changes");
  if ((await pending.count()) === 0) return 0;
  return Number.parseInt((await pending.textContent()) ?? "", 10) || 0;
}

/**
 * Do something that ends an open edit: with unsaved changes the bar ASKS first, and the step agrees — the
 * scenario said to do it. Without any, nothing is asked.
 */
export async function discardingChanges(page: Page, act: () => Promise<void>): Promise<void> {
  const changes = await unsaved(page);
  await act();
  if (changes > 0) {
    const discard = page.getByRole("button", { name: "Discard changes" });
    await expect(discard).toBeVisible();
    await discard.click();
    await expect(discard).toBeHidden();
  }
}

/** The audience's words in the bar: "Only me", "Everyone", "Role: admin". */
export const AUDIENCE = "edit-audience";

export async function chooseAudience(page: Page, label: string): Promise<void> {
  await discardingChanges(page, () => chooseOption(page, AUDIENCE, label));
  await expect(page.getByTestId("edit-target")).toContainText(label);
}

/** An audience's line in the open list, for what it says of itself. */
export async function audienceOption(page: Page, label: string): Promise<Locator> {
  await page.getByTestId(AUDIENCE).click();
  await expect(dropdown(page)).toBeVisible();
  return option(page, label);
}

/** The exported page file as text, kept through the scenario: a fresh opening of a page is another admin's browser. */
const kept = new WeakMap<Page, string>();
export const keepPage = (page: Page, text: string): void => {
  kept.set(page, text);
};
export const keptPage = async (page: Page): Promise<string> => kept.get(page) ?? "";

export { closeDropdown };
