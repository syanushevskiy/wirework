/**
 * The ONE place the suite knows antd's DOM. A Select's options open in a
 * popup with no accessible click target (its role=option items are a hidden
 * list for screen readers), so picking one goes by the popup's title
 * attributes. Everything else in the suite uses roles and test ids.
 */
import { expect, type Locator, type Page } from "@playwright/test";
import { GRID_FILTER_DROPDOWN, GRID_FILTER_TRIGGER } from "./ag-grid";

/**
 * The open antd dropdown (a Select or an AutoComplete popup). Excludes one
 * that is animating out: closing and opening overlap, and both are briefly
 * "not hidden".
 */
export const dropdown = (page: Page) =>
  page.locator(
    ".ant-select-dropdown:not(.ant-select-dropdown-hidden):not(.ant-slide-up-leave):not(.ant-slide-up-leave-active)",
  );

/**
 * An option in the open dropdown. antd puts the label in `title`, so an
 * exact match is a title match; `prefix` covers labels that carry a
 * trailing description ("reset-counter — Set demo.counter back to 0").
 */
export const option = (page: Page, label: string, match: "exact" | "prefix" = "exact") =>
  dropdown(page).locator(
    match === "exact" ? `.ant-select-item-option[title="${label}"]` : `.ant-select-item-option[title^="${label}"]`,
  );

/** A Select's arrow (what opens and closes its list) and its clear button, the Select found inside `within`. */
export const selectArrow = (within: Locator) => within.locator(".ant-select .ant-select-suffix");
export const selectClear = (within: Locator) => within.locator(".ant-select .ant-select-clear");

/**
 * Under the pointer a Select shows its clear button BESIDE its arrow — both in view, the button before the arrow and
 * apart from it, and what is chosen running under neither. (antd draws the two on one spot and swaps them; the
 * widgets' stylesheet sets them apart.)
 */
export async function expectClearBesideArrow(within: Locator): Promise<void> {
  const select = within.locator(".ant-select");
  await select.hover();
  // Both fade in over a fifth of a second: the assertions wait it out.
  await expect(selectClear(within)).toHaveCSS("opacity", "1");
  await expect(selectArrow(within)).toHaveCSS("opacity", "1");
  const [clear, arrow, chosen] = await Promise.all([
    selectClear(within).boundingBox(),
    selectArrow(within).boundingBox(),
    select.locator(".ant-select-content").boundingBox(),
  ]);
  if (clear === null || arrow === null || chosen === null) throw new Error("the select has no clear button or arrow");
  expect(clear.x + clear.width, "the clear button ends before the arrow begins").toBeLessThanOrEqual(arrow.x);
  expect(chosen.x + chosen.width, "what is chosen ends before the clear button").toBeLessThanOrEqual(clear.x);
}

/** More options than any Select of the application has: where a walk through a list gives up whatever happens. */
const MOST_OPTIONS = 500;

/** The option antd has highlighted in the open dropdown — where Enter would land. */
const activeOption = (page: Page) => dropdown(page).locator(".ant-select-item-option-active");

/**
 * Open an antd Select by its test id and pick one option — with the
 * KEYBOARD, as a person who cannot reach the mouse would: Down until the
 * highlighted option is the one wanted, then Enter. A mouse click on the
 * option is what a Select near the bottom of a long page cannot take: its
 * popup opens partly outside the viewport, Playwright scrolls the page to
 * reach the option, antd re-aligns and re-creates the popup on the scroll,
 * and the two chase each other until the click times out. The keyboard
 * needs no scrolling and antd keeps the highlighted option rendered.
 */
export async function chooseOption(page: Page, testId: string, label: string, match: "exact" | "prefix" = "exact") {
  const control = page.getByTestId(testId);
  await control.click();
  await expect(dropdown(page)).toBeVisible();
  const wanted = (title: string | null): boolean =>
    title !== null && (match === "exact" ? title === label : title.startsWith(label));
  // The list is VIRTUAL: only the options near the highlighted one are in the page, so how many there are cannot be
  // counted there (it was — and an option past the rendered ones was "not in the dropdown" the day the list grew).
  // Down goes on until the highlight is back where it began: antd goes round from the last option to the first.
  let first: string | null = null;
  for (let step = 0; step < MOST_OPTIONS; step += 1) {
    const title = await activeOption(page).getAttribute("title");
    if (wanted(title)) {
      await control.press("Enter");
      await expect(dropdown(page)).toHaveCount(0);
      return;
    }
    if (step === 0) first = title;
    else if (title === first) break;
    await control.press("ArrowDown");
    // The highlight moves a moment after the key: wait for it, or the same option is read twice and taken for
    // the round's end. (A list of one option never moves: the wait gives up and the round ends.)
    await expect
      .poll(() => activeOption(page).getAttribute("title"), { timeout: 2_000 })
      .not.toBe(title)
      .catch(() => undefined);
  }
  throw new Error(`no option "${label}" in the dropdown of "${testId}"`);
}

/** A form control that is a dropdown (its box is a combobox); a plain field is the input itself. */
export const isSelect = async (control: Locator): Promise<boolean> => (await control.getByRole("combobox").count()) > 0;

/**
 * The open filter dropdown of a table column header (the widget's list of
 * values, its search box or its period). Like a Select's
 * popup it lives outside the table; one that is animating out is excluded.
 */
export const headerFilterDropdown = (page: Page) =>
  page.locator(`.ant-table-filter-dropdown, ${GRID_FILTER_DROPDOWN}`).locator("visible=true").last();

/**
 * The trigger of a column header's filter dropdown (the filter or search
 * icon) — by antd's class, because a header with a filter ROW holds other
 * buttons and icons too (the field's clear, its search icon).
 */
export const headerFilterTrigger = (header: Locator) =>
  header.locator(`.ant-table-filter-trigger, ${GRID_FILTER_TRIGGER}`);

/** The open Popconfirm (a question asked before a destructive click); it lives outside the trigger. */
export const confirmQuestion = (page: Page) => page.locator(".ant-popconfirm:not(.ant-popover-hidden)");

/** A button of the open Popconfirm. */
export const confirmButton = (page: Page, label: string) => confirmQuestion(page).getByRole("button", { name: label });

/**
 * A tip antd shows under the pointer, by its words. (A popover — the column menu's list — is a "tooltip" by role
 * too: a tip is told by antd's own class.)
 */
export const tip = (page: Page, words: string) =>
  page.locator(".ant-tooltip:not(.ant-tooltip-hidden)").filter({ hasText: words });

/** Close an open Select's popup without choosing. */
export const closeDropdown = async (page: Page) => {
  await page.keyboard.press("Escape");
  await dropdown(page).waitFor({ state: "hidden" });
};

/* ----------------------------- antd's Menu (the menu widget) ----------------------------- */

/** The captions of a Menu's groups, as antd titles them. */
export const menuGroupTitles = (menu: Locator) => menu.locator(".ant-menu-item-group-title");

/** The line of a Menu antd shows as the SELECTED one — the highlight a person sees. */
export const selectedMenuLines = (menu: Locator) => menu.locator("li.ant-menu-item-selected");

/** What a line of a Menu shows as its icon. */
export const menuLineIcon = (line: Locator) => line.locator(".ant-menu-item-icon").first();

/** The words of a line — in a collapsed Menu antd keeps them in the DOM and fades them out: their opacity says so. */
export const menuLineWordsOpacity = (line: Locator): Promise<string> =>
  line.locator(".ant-menu-title-content").evaluate((words) => getComputedStyle(words).opacity);

/**
 * A submenu whole — its title and, when open, its items —, found by something in its title. A submenu inside a
 * submenu is inside that one's element too: every match holds the title, and the LAST is the submenu's own.
 */
export const submenuOf = (menu: Locator, inTitle: Locator) =>
  menu.locator("li.ant-menu-submenu").filter({ has: inTitle }).last();

/** The items of a submenu a COLLAPSED Menu opens beside itself, outside the menu's own box. */
export const submenuPopup = (page: Page) => page.locator(".ant-menu-submenu-popup:not(.ant-menu-submenu-hidden)");

/**
 * The list ONE submenu title opened beside itself (a collapsed Menu; a submenu inside a popup opens its own beside
 * that): antd names it in the title's `aria-controls`.
 */
export async function popupOfSubmenu(page: Page, title: Locator): Promise<Locator> {
  const id = await title.getAttribute("aria-controls");
  if (id === null) throw new Error("The submenu's title names no list it opens");
  return page.locator(`[id="${id}"]`);
}
