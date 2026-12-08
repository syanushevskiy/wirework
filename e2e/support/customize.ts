/**
 * The CUSTOMIZE BAR above a page (doc/ADR/0026-customization-ux.md) as the suite drives it: the view's and the page's
 * actions live in ONE menu behind three dots (the page's in its "Admin" submenu), what they ask for in dialogs, who
 * the page is for in one list, and an edit's Save and Discard in the banner under the bar. One place, so a step says
 * what a person does, not where it is.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { chooseOption, closeDropdown, dropdown, option } from "./antd";

/** A line of an open action menu, by the test id of what it says. */
const menuLine = (page: Page, testId: string): Locator =>
  page.getByRole("menuitem").filter({ has: page.getByTestId(testId) });

/**
 * Whose action: the VIEW's stand in the menu behind the three dots; the PAGE's — its file, exported and imported —
 * one level down, in that menu's "Admin" submenu.
 */
export type ActionOf = "view" | "page";

/** One try is short: what did not hold is gone to again (`settled`). */
const SOON = { timeout: 2000 };

/**
 * The "Admin" submenu opens under a RESTING pointer and closes when the pointer is no longer on it. The suite's
 * pointer does not travel: it is put on the title at once — while the menu may still be opening, or the bar still
 * settling under it — and then rests, so now and then the submenu did not open, or closed again before its line was
 * pressed. So the suite goes there again, as a person's hand would: from another line of the menu — a pointer
 * already on the title enters nothing — onto the title, until the submenu is open and `then` holds.
 */
async function inAdmin(page: Page, then: () => Promise<void>): Promise<void> {
  const admin = menuLine(page, "view-admin");
  await expect(async () => {
    if (!(await admin.isVisible())) await page.getByTestId("view-actions").click(SOON);
    await menuLine(page, "view-save-as").hover(SOON);
    await admin.hover(SOON);
    await expect(admin).toHaveAttribute("aria-expanded", "true", SOON);
    await then();
  }).toPass();
}

/** Open the menu behind the three dots — and its "Admin" submenu for an action of the page — and do `then` in it. */
async function inActions(page: Page, of: ActionOf, then: () => Promise<void>): Promise<void> {
  if (of === "page") return inAdmin(page, then);
  await page.getByTestId("view-actions").click();
  await then();
}

/** The open "Admin" submenu, for a step that reads it. */
export const openAdminSubmenu = (page: Page, then: () => Promise<void>) => inAdmin(page, then);

/** Open the menu and use one of its actions. */
async function pressAction(page: Page, of: ActionOf, testId: string): Promise<void> {
  const line = menuLine(page, testId);
  const wait = of === "page" ? SOON : undefined;
  // The press is the LAST thing a try does: once it lands, nothing is tried again.
  await inActions(page, of, async () => {
    await expect(line).toBeVisible(wait);
    await expect(line).not.toHaveAttribute("aria-disabled", "true", wait);
    await line.click(wait);
  });
}

export const viewAction = (page: Page, testId: string) => pressAction(page, "view", testId);
export const pageAction = (page: Page, testId: string) => pressAction(page, "page", testId);

/** An action of the menu that cannot be used, and why — said in the line under it. Escape closes the menu again. */
export async function lockedAction(page: Page, of: ActionOf, testId: string, reason?: RegExp): Promise<void> {
  const line = menuLine(page, testId);
  const wait = of === "page" ? SOON : undefined;
  await inActions(page, of, async () => {
    await expect(line).toHaveAttribute("aria-disabled", "true", wait);
    if (reason !== undefined) await expect(page.getByTestId(`${testId}-reason`)).toHaveText(reason, wait);
  });
  await page.keyboard.press("Escape");
  await expect(line).toBeHidden();
  await expect(menuLine(page, "view-save-as")).toBeHidden();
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
