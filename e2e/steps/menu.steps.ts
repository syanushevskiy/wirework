/**
 * The MENU widget (doc/ADR/0025-menu.md): the application's, mounted by the playground beside its pages, and one a
 * page holds. Its edge is a line the pointer drags — a REAL drag here, the mouse down on the line, moved and let go.
 */
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { settledBox } from "../support/grid";
import {
  menuGroupTitles,
  menuLineIcon,
  menuLineWordsOpacity,
  popupOfSubmenu,
  selectedMenuLines,
  submenuOf,
  submenuPopup,
} from "../support/antd";
import {
  menuItem,
  menuItemLabel,
  menuOf,
  menuResizer,
  RAIL_WIDTH,
  resizerPoint,
  type WhichMenu,
} from "../support/menu";

const { Given, When, Then } = createBdd();

/** The key the playground's menu keeps its state under (`stateKey: "playground"`). */
const STATE_KEY = "wirework:menu:playground";

/* ------------------------------- the items ------------------------------- */

Then("the menu lists {string}", async ({ page }, labels: string) => {
  await expect(menuOf(page).getByTestId("menu-item")).toHaveText(labels.split(", "));
});

Then("the menu has the captions {string}", async ({ page }, captions: string) => {
  await expect(menuGroupTitles(menuOf(page))).toHaveText(captions.split(", "));
});

Then(/^the current item of the (menu|page's menu) is "([^"]*)"$/, async ({ page }, which: WhichMenu, key: string) => {
  await expect(menuOf(page, which)).toHaveAttribute("data-selected", key);
  await expect(menuItemLabel(page, key, which)).toHaveAttribute("aria-current", "page");
  // One item only is the current one — said, and SHOWN: the one line the menu highlights is this item's.
  await expect(menuOf(page, which).locator('[data-testid="menu-item"][aria-current="page"]')).toHaveCount(1);
  await expect(selectedMenuLines(menuOf(page, which))).toHaveCount(1);
  await expect(selectedMenuLines(menuOf(page, which)).locator(`[data-key="${key}"]`)).toHaveCount(1);
});

Then("the menu has no current item", async ({ page }) => {
  await expect(menuOf(page)).toHaveAttribute("data-selected", "");
  await expect(menuOf(page).locator('[data-testid="menu-item"][aria-current="page"]')).toHaveCount(0);
  await expect(selectedMenuLines(menuOf(page))).toHaveCount(0);
});

When(/^I pick "([^"]*)" in the (menu|page's menu)$/, async ({ page }, key: string, which: WhichMenu) => {
  await menuItem(page, key, which).click();
});

/**
 * With the key that opens a link in ANOTHER tab: the browser's own business. The step waits for that tab — so what
 * follows it is asserted after the click was dealt with, not before — and keeps it for the scenario to ask about.
 */
const otherTabs = new WeakMap<Page, Page>();
When("I pick {string} in the menu for another tab", async ({ page }, key: string) => {
  const [tab] = await Promise.all([
    page.context().waitForEvent("page"),
    menuItemLabel(page, key).click({ modifiers: ["ControlOrMeta"] }),
  ]);
  otherTabs.set(page, tab);
});

Then("the other tab shows the address {string}", async ({ page }, path: string) => {
  const tab = otherTabs.get(page);
  if (tab === undefined) throw new Error("No other tab was opened in this scenario");
  await expect(tab).toHaveURL((url) => url.pathname === path);
  await tab.close();
});

When("I rest the pointer on the item {string} of the menu", async ({ page }, key: string) => {
  await menuItem(page, key).hover();
});

/** A collapsed menu's item names itself in a tip outside the page. */
Then("the menu's tip reads {string}", async ({ page }, text: string) => {
  await expect(page.getByRole("tooltip").filter({ hasText: text })).toBeVisible();
});

Then("the item {string} of the menu shows only its icon", async ({ page }, key: string) => {
  // The item is as wide as the rail leaves it, and what it shows is an icon: its words are not to be seen.
  const box = await menuItem(page, key).boundingBox();
  expect(box?.width ?? 0).toBeLessThanOrEqual(RAIL_WIDTH);
  await expect(menuLineIcon(menuItem(page, key))).toBeVisible();
  await expect.poll(() => menuLineWordsOpacity(menuItem(page, key))).toBe("0");
});

/* ---------------------------- who gets which item ---------------------------- */

/** Shown and not to be used: greyed out by the menu, and no link — nothing another tab could open. */
Then(/^the item "([^"]*)" of the menu is (disabled|enabled)$/, async ({ page }, key: string, state: string) => {
  const disabled = state === "disabled";
  await expect(menuItemLabel(page, key)).toHaveAttribute("data-disabled", String(disabled));
  await expect(menuItem(page, key)).toHaveAttribute("aria-disabled", String(disabled));
  await expect(menuItem(page, key).getByRole("link")).toHaveCount(disabled ? 0 : 1);
});

/** A press on an item that may not take one: made all the same, where the item is. */
When("I press the disabled item {string} of the menu", async ({ page }, key: string) => {
  await menuItem(page, key).click({ force: true });
});

Then("the menu has no item {string}", async ({ page }, key: string) => {
  await expect(menuItemLabel(page, key)).toHaveCount(0);
});

/* ------------------------------- a submenu ------------------------------- */

/** A submenu's own line: its title, which a press opens and closes. */
const submenuTitle = (page: Page, key: string) =>
  menuOf(page)
    .getByRole("menuitem")
    .filter({ has: page.locator(`[data-testid="menu-submenu"][data-key="${key}"]`) });

Then("the menu has the submenu {string}, named {string}", async ({ page }, key: string, label: string) => {
  await expect(menuOf(page).locator(`[data-testid="menu-submenu"][data-key="${key}"]`)).toHaveText(label);
});

Then(/^the submenu "([^"]*)" of the menu is (open|closed)$/, async ({ page }, key: string, state: string) => {
  await expect(submenuTitle(page, key)).toHaveAttribute("aria-expanded", String(state === "open"));
});

/** A press on the submenu's title: it opens, or closes. */
When(/^I (open|close) the submenu "([^"]*)" of the menu$/, async ({ page }, verb: string, key: string) => {
  await expect(submenuTitle(page, key)).toHaveAttribute("aria-expanded", String(verb === "close"));
  await submenuTitle(page, key).click();
  await expect(submenuTitle(page, key)).toHaveAttribute("aria-expanded", String(verb === "open"));
});

/** What an OPEN submenu shows under its title, in order. */
Then("the submenu {string} of the menu lists {string}", async ({ page }, key: string, labels: string) => {
  const list = submenuOf(menuOf(page), page.locator(`[data-testid="menu-submenu"][data-key="${key}"]`));
  await expect(list.getByTestId("menu-item").filter({ visible: true })).toHaveText(labels.split(", "));
});

Then("the item {string} is not to be seen in the menu", async ({ page }, key: string) => {
  await expect(menuItemLabel(page, key).filter({ visible: true })).toHaveCount(0);
});

const besideTheRail = (page: Page) => submenuPopup(page).getByTestId("menu-item");

/** A submenu INSIDE a submenu, while the menu is collapsed: its title is a line of the list beside the rail. */
const submenuTitleBeside = (page: Page, key: string) =>
  submenuPopup(page)
    .getByRole("menuitem")
    .filter({ has: page.locator(`[data-testid="menu-submenu"][data-key="${key}"]`) });

/** The submenus the pointer rests on beside a collapsed menu, from the rail's inwards — a scenario's own page. */
const restedOn = new WeakMap<Page, string[]>();

/**
 * The pointer brought along the submenus it rests on — the rail's, then each one inside — until every list is
 * open. The suite's pointer does not travel as a hand does: it is at one place and then at another, and now and
 * then a list closes behind it or the next one does not open. Then it goes AWAY first (a pointer that has not left
 * does not come back) and walks the whole way again.
 */
async function restOnSubmenus(page: Page): Promise<void> {
  const [outer, ...inner] = restedOn.get(page) ?? [];
  if (outer === undefined) throw new Error("The pointer rests on no submenu of the menu yet");
  const soon = { timeout: 1_500 };
  let again = false;
  await expect(async () => {
    if (again) await page.mouse.move(1_500, 700);
    again = true;
    await submenuTitle(page, outer).hover(soon);
    await expect(besideTheRail(page).first()).toBeVisible(soon);
    for (const key of inner) {
      await submenuTitleBeside(page, key).hover(soon);
      await expect(submenuTitleBeside(page, key)).toHaveAttribute("aria-expanded", "true", soon);
    }
  }).toPass({ timeout: 20_000 });
}

/** Collapsed, a submenu is an icon: under the pointer its items open BESIDE the rail, outside the menu's own box. */
When("I rest the pointer on the submenu {string} of the menu", async ({ page }, key: string) => {
  restedOn.set(page, [key]);
  await restOnSubmenus(page);
});

Then("beside the menu its submenu shows {string}", async ({ page }, labels: string) => {
  await expect(besideTheRail(page).filter({ visible: true })).toHaveText(labels.split(", "));
  // Beside the rail, not in it: to the right of the menu's edge.
  // (It opens with a motion that grows it from the rail: measured once it has stopped moving.)
  const menu = await settledBox(menuOf(page));
  const first = await settledBox(besideTheRail(page).first());
  expect(first.x).toBeGreaterThanOrEqual(menu.x + menu.width);
});

When("I rest the pointer on the submenu {string} beside the menu", async ({ page }, key: string) => {
  restedOn.set(page, [...(restedOn.get(page) ?? []), key]);
  await restOnSubmenus(page);
});

/** Its items open in a list of their own, beside the list its title is in. */
Then("beside that the submenu {string} shows {string}", async ({ page }, key: string, labels: string) => {
  const title = submenuTitleBeside(page, key);
  await expect(title).toHaveAttribute("aria-expanded", "true");
  const list = await popupOfSubmenu(page, title);
  await expect(list.getByTestId("menu-item").filter({ visible: true })).toHaveText(labels.split(", "));
  const outer = await settledBox(title);
  const first = await settledBox(list.getByTestId("menu-item").first());
  expect(first.x).toBeGreaterThanOrEqual(outer.x + outer.width);
});

/** The item pressed in a list beside the rail — the pointer brought along the submenus again when the list is gone. */
When("I pick {string} beside the menu", async ({ page }, key: string) => {
  const item = besideTheRail(page).and(page.locator(`[data-key="${key}"]`));
  await expect(async () => {
    if (!(await item.isVisible())) await restOnSubmenus(page);
    await item.click({ timeout: 1_500 });
  }).toPass({ timeout: 20_000 });
});

/* -------------------------------- the width -------------------------------- */

/** Open, and that wide — said by the widget, and so on the page (the edge moves with a short motion: the box is polled). */
Then(/^the (menu|page's menu) is open, (\d+) pixels wide$/, async ({ page }, which: WhichMenu, width: number) => {
  await expect(menuOf(page, which)).toHaveAttribute("data-state", "open");
  await expect(menuOf(page, which)).toHaveAttribute("data-width", String(width));
  await expect.poll(async () => (await menuOf(page, which).boundingBox())?.width).toBe(Number(width));
});

Then("the menu is collapsed to its icons", async ({ page }) => {
  await expect(menuOf(page)).toHaveAttribute("data-state", "collapsed");
  await expect.poll(async () => (await menuOf(page).boundingBox())?.width).toBe(RAIL_WIDTH);
});

/** The page takes what the menu leaves: its column is the window less the menu. */
Then("the page beside the menu is {int} pixels wide", async ({ page }, width: number) => {
  await expect.poll(async () => (await page.locator(".pg-main").boundingBox())?.width).toBe(width);
});

Then("the menu is as tall as the window and at its top", async ({ page }) => {
  await expect
    .poll(async () => {
      const box = await menuOf(page).boundingBox();
      return box === null ? "" : `${box.y}/${box.height}`;
    })
    .toBe(`0/${page.viewportSize()?.height ?? 0}`);
});

/* ----------------------------- the toggle button ----------------------------- */

/** The button at the menu's top that collapses it and opens it again. */
const toggleButton = (page: Page) => menuOf(page).getByTestId("menu-toggle");

/** What the button does next is its name: "Collapse Pages", "Open Pages". */
Then("the toggle button of the menu is named {string}", async ({ page }, name: string) => {
  await expect(toggleButton(page)).toHaveAccessibleName(name);
});

When("I press the toggle button of the menu", async ({ page }) => {
  await toggleButton(page).click();
});

/** Out of sight it is still in the page (hidden by opacity, so the keyboard reaches it): what shows is its style. */
Then(/^the toggle button of the menu is (in sight|out of sight)$/, async ({ page }, look: string) => {
  await expect(toggleButton(page)).toHaveCSS("opacity", look === "in sight" ? "1" : "0");
});

/** The keyboard goes to the button: Tab, until the focus is on it — it is among the page's first stops. */
When("I reach the toggle button of the menu with the keyboard", async ({ page }) => {
  await expect(async () => {
    await page.keyboard.press("Tab");
    await expect(toggleButton(page)).toBeFocused({ timeout: 250 });
  }).toPass({ timeout: 10_000 });
});

/* --------------------------------- the edge --------------------------------- */

async function dragEdge(page: Page, by: number, which: WhichMenu = "menu"): Promise<void> {
  const from = await resizerPoint(page, which);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by, from.y, { steps: 6 });
  await page.mouse.up();
}

When(
  /^I drag the edge of the (menu|page's menu) (\d+) pixels to the (left|right)$/,
  async ({ page }, which: WhichMenu, by: number, side: string) => {
    await dragEdge(page, side === "left" ? -Number(by) : Number(by), which);
  },
);

/** The mouse is down on the line and moved, and NOT let go: what the menu shows while it is dragged. */
When("I hold the edge of the menu and move it {int} pixels to the right", async ({ page }, by: number) => {
  const from = await resizerPoint(page);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + by, from.y, { steps: 6 });
});

When("I let the edge of the menu go", async ({ page }) => {
  await page.mouse.up();
});

When("I double click the edge of the menu", async ({ page }) => {
  const at = await resizerPoint(page);
  await page.mouse.dblclick(at.x, at.y);
});

When("I rest the pointer on the edge of the menu", async ({ page }) => {
  const at = await resizerPoint(page);
  await page.mouse.move(at.x, at.y);
});

When("I move the pointer away from the menu", async ({ page }) => {
  await page.mouse.move(900, 400);
});

When("I press {string} on the edge of the menu", async ({ page }, key: string) => {
  await menuResizer(page).focus();
  await page.keyboard.press(key);
});

Then(/^the edge of the menu can be moved (both ways|only narrower|only wider)$/, async ({ page }, ways: string) => {
  const moves = { "both ways": "both", "only narrower": "narrower", "only wider": "wider" }[ways] ?? "";
  await expect(menuResizer(page)).toHaveAttribute("data-moves", moves);
});

/** The line as it is drawn: how thick, and whether in the accent colour (blue: more blue than red or green). */
const lineOf = (page: Page) =>
  menuResizer(page).evaluate((edge) => {
    const line = getComputedStyle(edge, "::before");
    const [red = 0, green = 0, blue = 0] = (line.backgroundColor.match(/\d+(\.\d+)?/g) ?? []).map(Number);
    return `${line.width} ${blue > red + 40 && blue > green + 40 ? "blue" : "grey"}`;
  });

Then(/^the edge of the menu is a (thin grey|blue) line$/, async ({ page }, look: string) => {
  await expect.poll(() => lineOf(page)).toBe(look === "blue" ? "2px blue" : "1px grey");
});

/** What the badge on the line shows: "left, line, right", "left" or "right". */
Then("the edge of the menu shows the arrows {string}", async ({ page }, arrows: string) => {
  const hint = menuResizer(page).getByTestId("menu-resizer-hint");
  await expect(hint).toBeVisible();
  await expect
    .poll(() =>
      hint
        .locator("[data-arrow]")
        .evaluateAll((parts) => parts.map((part) => part.getAttribute("data-arrow")).join(", ")),
    )
    .toBe(arrows);
});

Then("the edge of the menu shows no arrows", async ({ page }) => {
  await expect(menuResizer(page).getByTestId("menu-resizer-hint")).toBeHidden();
});

Then(
  "the edge of the menu says the menu is {int} pixels wide, of {int} to {int}",
  async ({ page }, now: number, min: number, max: number) => {
    await expect(menuResizer(page)).toHaveAttribute("aria-valuenow", String(now));
    await expect(menuResizer(page)).toHaveAttribute("aria-valuemin", String(min));
    await expect(menuResizer(page)).toHaveAttribute("aria-valuemax", String(max));
  },
);

/* ------------------------------ what is kept ------------------------------ */

/** BEFORE opening a page: what the browser's local storage holds for the menu — written once, not again on a reload. */
Given("the browser keeps for the menu {string}", async ({ page }, text: string) => {
  await page.addInitScript(
    ([key, value]) => {
      if (globalThis.sessionStorage.getItem("ww-menu-seeded") !== null) return;
      globalThis.sessionStorage.setItem("ww-menu-seeded", "yes");
      globalThis.localStorage.setItem(key, value);
    },
    [STATE_KEY, text] as const,
  );
});

Then("the browser keeps the menu's state as {string}", async ({ page }, text: string) => {
  await expect.poll(() => page.evaluate((key) => globalThis.localStorage.getItem(key), STATE_KEY)).toBe(text);
});

Then("the browser keeps no state of the menu", async ({ page }) => {
  await expect.poll(() => page.evaluate((key) => globalThis.localStorage.getItem(key), STATE_KEY)).toBeNull();
});
