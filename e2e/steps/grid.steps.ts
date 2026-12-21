/**
 * The GRID table (@wirework/ag-grid): what it has that the tables' steps
 * (table.steps.ts — they find a row, a cell and the scroll box of either)
 * do not cover: the FILTERS MENU, a cut text's tip, the grid's own keyboard,
 * and what a table says while it loads.
 */
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { closeDropdown, expectClearBesideArrow, headerFilterTrigger, option } from "../support/antd";
import { GRID_HEADER, GRID_SIDEWAYS_SCROLLBAR, GRID_TABLE, gridFocusCell } from "../support/ag-grid";
import type { Console } from "../support/console";
import { settledBox } from "../support/grid";
import { popupMenuItems } from "../support/menu";
import { live } from "../support/page";
import { editStateJson } from "../support/state";
import { infiniteTable, scrollBox, tableCell, tableRow, tableRows } from "../support/table";

const { When, Then } = createBdd();

/* ----------------------------- filters menu ----------------------------- */

/** The button above the table that opens the menu: a filter icon with the word "Filters". */
const filtersButton = (page: Page) =>
  live(page).locator(GRID_TABLE).getByRole("button", { name: "Filters", exact: true });
/** The list of filters the menu opens — a popover outside the page, found by its own name. */
const filtersMenu = (page: Page) => page.getByTestId("table-filters-menu");
/** One filter of it, by its label. */
const menuFilter = (page: Page, label: string) =>
  filtersMenu(page).locator(`[data-testid="table-menu-filter"][data-label="${label}"]`);
/** The control of a STANDARD filter: it says what it is applying. */
const menuControl = (page: Page, label: string) => menuFilter(page, label).getByTestId("table-menu-control");

When("I open the filters menu of the table", async ({ page }) => {
  await expect(filtersButton(page)).toContainText("Filters");
  await filtersButton(page).click();
  await expect(filtersMenu(page)).toBeVisible();
});

/** A press on its button again closes it — as a press anywhere outside would. */
When("I close the filters menu of the table", async ({ page }) => {
  await filtersButton(page).click();
  await expect(filtersMenu(page)).toBeHidden();
});

Then("the table has no filters menu", async ({ page }) => {
  await expect(infiniteTable(page)).toBeVisible();
  await expect(filtersButton(page)).toHaveCount(0);
});

/** The filters in order, by their labels: "Message, Runner, Started, Status". */
Then("the filters menu offers {string}", async ({ page }, labels: string) => {
  await expect
    .poll(() =>
      filtersMenu(page)
        .getByTestId("table-menu-filter")
        .evaluateAll((filters) => filters.map((filter) => filter.getAttribute("data-label"))),
    )
    .toEqual(labels.split(", "));
});

/** How many of the menu's filters are filtering — what its button says. */
Then("the filters menu counts {int} filter(s)", async ({ page }, count: number) => {
  await expect(filtersButton(page)).toHaveAttribute("data-count", String(count));
});

Then(
  /^the "([^"]*)" filter of the filters menu is (filtering|not filtering)$/,
  async ({ page }, label: string, state: string) => {
    await expect(menuFilter(page, label)).toHaveAttribute("data-active", String(state === "filtering"));
  },
);

/** Typing alone filters nothing: Enter applies the text. An empty text takes the filter away. */
When("I type {string} into the {string} filter of the filters menu", async ({ page }, text: string, label: string) => {
  const field = menuControl(page, label).getByRole("searchbox");
  await field.fill(text);
  await field.press("Enter");
});

/** Picking a chosen value again unpicks it; the list of options is closed afterwards — the menu stays open. */
When("I pick {string} in the {string} filter of the filters menu", async ({ page }, value: string, label: string) => {
  await menuControl(page, label).getByRole("combobox").click();
  await option(page, value).click();
  await closeDropdown(page);
  await expect(filtersMenu(page)).toBeVisible();
});

/** A menu filter's select — a small one — has its clear button beside its arrow, never in its place. */
Then(
  "the {string} filter of the filters menu shows its clear button beside its arrow",
  async ({ page }, label: string) => {
    await expectClearBesideArrow(menuControl(page, label));
  },
);

/** The ends are TYPED key by key, each confirmed with Enter; "" leaves an end open. */
When(
  "I filter from {string} to {string} in the {string} filter of the filters menu",
  async ({ page }, from: string, to: string, label: string) => {
    const fields = menuControl(page, label).getByRole("textbox");
    for (const [index, date] of [from, to].entries()) {
      if (date === "") continue;
      await fields.nth(index).click();
      await fields.nth(index).pressSequentially(date);
      await fields.nth(index).press("Enter");
    }
  },
);

/** What the filter is APPLYING: the text, the values ("qa-1, qa-2") or the period ("2026-10-01, 2026-10-10"); "" = nothing. */
Then("the {string} filter of the filters menu holds {string}", async ({ page }, label: string, values: string) => {
  await expect(menuControl(page, label)).toHaveAttribute("data-values", values.split(", ").join(","));
});

/** A filter the HOST registered: a switch, found by its name. */
When(/^I turn (on|off) "([^"]*)" in the filters menu$/, async ({ page }, state: string, name: string) => {
  const toggle = filtersMenu(page).getByRole("switch", { name, exact: true });
  await expect(toggle).toHaveAttribute("aria-checked", String(state === "off"));
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", String(state === "on"));
});

Then(/^"([^"]*)" is (on|off) in the filters menu$/, async ({ page }, name: string, state: string) => {
  await expect(filtersMenu(page).getByRole("switch", { name, exact: true })).toHaveAttribute(
    "aria-checked",
    String(state === "on"),
  );
});

/** Reset filters by nothing for every filter of the menu — and leaves the others (a header's, the bar's) alone. */
When("I reset the filters menu", async ({ page }) => {
  await page.getByTestId("table-filters-reset").click();
  await expect(page.getByTestId("table-filters-reset")).toBeDisabled();
});

/* ------------------------------- settings -------------------------------- */

/** A setting that is not a text or a whole number — a switch (`false`), a list (`[]`) — written as JSON. */
When("I edit the state JSON setting {string} to the JSON {string}", async ({ page }, path: string, json: string) => {
  await editStateJson(page, path, JSON.parse(json) as unknown);
});

/** A table told not to select cells (`cellSelection: false`): nothing is selected, whatever was pressed, and no menu opened. */
Then("the table selects no cells and opens no cell menu", async ({ page }) => {
  await expect(infiniteTable(page)).toHaveAttribute("data-cell-selection", "false");
  await expect(infiniteTable(page)).not.toHaveAttribute("data-selected");
  await expect(popupMenuItems(page)).toHaveCount(0);
});

/* ------------------------------- the order ------------------------------- */

/** How a column's header says it is sorted — to a screen reader, and so to the suite: ascending, descending or none. */
Then("the {string} column is sorted {word}", async ({ page }, title: string, order: string) => {
  await expect(infiniteTable(page).getByRole("columnheader", { name: title, exact: true })).toHaveAttribute(
    "aria-sort",
    order,
  );
});

/* ------------------------------ a cut text ------------------------------ */

/** The tip of a cut cell or header: outside the page, where the pointer rests. */
const tip = (page: Page) => page.getByTestId("table-cell-tip");

When(
  "I rest the pointer on the cell {string} of the table row {string}",
  async ({ page }, property: string, key: string) => {
    await tableCell(page, key, property).hover();
  },
);

When("I rest the pointer on the title of the {string} column", async ({ page }, title: string) => {
  await infiniteTable(page)
    .getByRole("columnheader", { name: title, exact: true })
    .getByTestId("table-column-title")
    .hover();
});

Then("a tip shows {string}", async ({ page }, text: string) => {
  await expect(tip(page)).toHaveText(text);
});

Then("no tip is shown", async ({ page }) => {
  await expect(tip(page)).toHaveCount(0);
});

/* -------------------------------- loading -------------------------------- */

Then(/^the infinite table is (loading|not loading)$/, async ({ page }, state: string) => {
  await expect(infiniteTable(page)).toHaveAttribute("data-loading", String(state === "loading"));
});

/**
 * The places of a windowed list whose rows are ON THEIR WAY (`loadingText`, both infinite tables): each is a row
 * saying so, and the ones in view are what the user sees instead of blank space.
 */
const loadingRows = (page: Page) => infiniteTable(page).getByTestId("table-loading-row");

Then("the rows on their way say {string}", async ({ page }, text: string) => {
  await expect(loadingRows(page).first()).toHaveText(text);
  // What the user SEES: one of them at least is in the list's box (the first rendered may be just above it).
  const box = await scrollBox(page).boundingBox();
  await expect
    .poll(() =>
      loadingRows(page).evaluateAll(
        (rows, within) =>
          rows.filter((row) => {
            const { top, bottom } = row.getBoundingClientRect();
            return within !== null && top >= within.y && bottom <= within.y + within.height;
          }).length,
        box,
      ),
    )
    .toBeGreaterThan(0);
  // Every one of them says it, none anything else.
  await expect(loadingRows(page).filter({ hasNotText: text })).toHaveCount(0);
});

/** No text for them (`loadingText: ""`): the places are blank, as the space around the rows is. */
Then("the rows on their way say nothing", async ({ page }) => {
  await expect(loadingRows(page).filter({ hasText: /\S/ })).toHaveCount(0);
});

Then("no row of the table is on its way", async ({ page }) => {
  await expect(loadingRows(page)).toHaveCount(0);
});

/** Whether the grid's spinner lies over its rows — not the same as loading: `loadingIndicator: "first"` shows it once. */
Then(/^the grid (shows its spinner|shows no spinner)$/, async ({ page }, state: string) => {
  await expect(live(page).locator(GRID_TABLE)).toHaveAttribute("data-spinning", String(state === "shows its spinner"));
});

/** A table that waits for its first answer (`loadingIndicator: "first"`) says nothing of its rows meanwhile. */
Then(/^the infinite table is (waiting|not waiting) for its first answer$/, async ({ page }, state: string) => {
  await expect(infiniteTable(page)).toHaveAttribute("data-waiting", String(state === "waiting"));
});

/**
 * From now on the fake servers keep their answers back, until "the server has had time to answer" — for a page
 * that is already open (a reload, a filter): what it shows WHILE it loads is then a fact, not a race.
 */
When("the server becomes slow to answer", async ({ page }) => {
  await page.evaluate(() => {
    (window as Console).wireworkHoldAnswers = true;
  });
});

/** What the table says where its rows would be, when it has none. */
Then("the infinite table says {string} in place of its rows", async ({ page }, text: string) => {
  await expect(infiniteTable(page).getByTestId("table-empty")).toHaveText(text);
});

/* ------------------------------- keyboard -------------------------------- */

/**
 * The grid's cells take the keyboard's focus (a table's rows do): a key pressed with the focus on one — Enter selects
 * its row, End goes to the last row known, Tab into the control the cell holds.
 */
When(
  "I press {string} on the cell {string} of the table row {string}",
  async ({ page }, key: string, property: string, row: string) => {
    // The grid's own cell is what holds the focus: the element around the widget's.
    const cell = tableRow(page, row).locator(gridFocusCell(property));
    await cell.focus();
    await cell.press(key);
  },
);

/**
 * A press inside a control of the filter row, moved sideways and let go — what selecting the field's text with the
 * mouse is. (The grid drags a column by its whole header: this press must not.)
 */
When("I drag the pointer inside the {string} filter of the table", async ({ page }, title: string) => {
  const field = infiniteTable(page)
    .getByTestId("table-filter")
    .and(page.locator(`[data-column="${title}"]`))
    .getByRole("searchbox");
  const box = await settledBox(field);
  const y = box.y + box.height / 2;
  await page.mouse.move(box.x + box.width - 6, y);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width - 20, y, { steps: 4 });
  await page.mouse.move(box.x - 120, y, { steps: 12 });
  await page.mouse.up();
});

/** The same from the trigger of a header's filter: pressed on the icon, moved across the columns before it, let go. */
When("I drag the pointer from the filter icon of the {string} column", async ({ page }, title: string) => {
  const trigger = headerFilterTrigger(infiniteTable(page).getByRole("columnheader", { name: title, exact: true }));
  const box = await settledBox(trigger);
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 12, y, { steps: 4 });
  await page.mouse.move(x - 260, y, { steps: 16 });
  await page.mouse.up();
});

/** A filter of the menu under a STANDARD name that the application registered itself: its own took the standard one's place. */
Then(
  "the {string} filter of the filters menu is the application's own {string}",
  async ({ page }, label: string, name: string) => {
    await expect(menuFilter(page, label)).toHaveAttribute("data-name", name);
    await expect(menuFilter(page, label).locator(`[data-host-filter="${name}"]`)).toBeVisible();
  },
);

/** A tool under a STANDARD name that the application registered itself: its own took the standard one's place. */
Then("the tool {string} of the table is the application's own", async ({ page }, name: string) => {
  await expect(
    infiniteTable(page).locator(`[data-testid="table-toolbar-item"][data-name="${name}"] [data-host-tool="${name}"]`),
  ).toBeVisible();
});

/** A period in the FILTER ROW: the two ends typed key by key, each confirmed with Enter; "" leaves an end open. */
When(
  "I filter from {string} to {string} in the {string} filter of the table",
  async ({ page }, from: string, to: string, title: string) => {
    const fields = infiniteTable(page)
      .getByTestId("table-filter")
      .and(page.locator(`[data-column="${title}"]`))
      .getByRole("textbox");
    for (const [index, date] of [from, to].entries()) {
      if (date === "") continue;
      await fields.nth(index).click();
      await fields.nth(index).pressSequentially(date);
      await fields.nth(index).press("Enter");
    }
  },
);

/**
 * A link clicked with the key that opens it in ANOTHER tab: the browser's own business — the page neither follows
 * it nor hears of it.
 */
When(
  "I click the link {string} in the table row {string} for another tab",
  async ({ page }, text: string, key: string) => {
    await tableRow(page, key)
      .getByRole("link", { name: text, exact: true })
      .click({ modifiers: ["ControlOrMeta"] });
  },
);

Then("the event log shows no {string} event", async ({ page }, event: string) => {
  await expect(page.getByTestId("panel-events")).toHaveAttribute("data-state", "open");
  await expect(page.locator(`[data-testid="event-log-row"][data-event="${event}"]`)).toHaveCount(0);
});

/** A tool of the bar above the table, by the name the page listed it under — the host's own among them. */
When("I use the tool {string} of the table", async ({ page }, name: string) => {
  await infiniteTable(page)
    .locator(`[data-testid="table-toolbar-item"][data-name="${name}"]`)
    .getByRole("button")
    .click();
});

/**
 * Scrollbars that TAKE ROOM, as on Windows — in the project of the suite that has them (`@scrollbars`,
 * playwright.config.ts). The step is the scenario's proof that it runs there: a box that scrolls is this much
 * smaller inside than outside.
 */
Then("the browser's scrollbars take {int} pixels of room", async ({ page }, thickness: number) => {
  const measured = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText = "position:absolute;top:-9999px;width:100px;height:100px;overflow:scroll";
    document.body.append(probe);
    const size = probe.offsetHeight - probe.clientHeight;
    probe.remove();
    return size;
  });
  expect(measured).toBe(thickness);
});

/** The strip of the sideways scrollbar stands UNDER the last row, not over it. */
Then("the last row of the table is not covered by the sideways scrollbar", async ({ page }) => {
  const bar = infiniteTable(page).locator(GRID_SIDEWAYS_SCROLLBAR);
  await expect
    .poll(async () => {
      const row = await tableRows(page).last().boundingBox();
      const strip = await bar.boundingBox();
      return row === null || strip === null ? Number.NaN : Math.round(row.y + row.height - strip.y);
    })
    .toBeLessThanOrEqual(1);
});

/** A key for whatever holds the focus now — the cell a key before it went to, a link the Tab key reached. */
When("I press {string} with the keyboard", async ({ page }, key: string) => {
  await page.keyboard.press(key);
});

/** The grid's header cells take the focus too: Enter on a sortable one sorts, as a click on its title does. */
When("I press {string} on the header of the {string} column", async ({ page }, key: string, title: string) => {
  const header = infiniteTable(page).getByRole("columnheader", { name: title, exact: true });
  await header.focus();
  await header.press(key);
});

Then("the link {string} of the table holds the keyboard's focus", async ({ page }, name: string) => {
  await expect(infiniteTable(page).getByRole("link", { name, exact: true }).first()).toBeFocused();
});

/** A filter of the menu whose params name no property says so where its control would stand. */
Then("the {string} filter of the filters menu says it names no property", async ({ page }, label: string) => {
  await expect(menuFilter(page, label).locator('[data-filter-problem="no-id"]')).toBeVisible();
});

/** A filter by dates on a table that keeps no periods (its `filterBetween` input is not bound) says so instead of a control. */
Then("the {string} filter of the filters menu says the table keeps no periods", async ({ page }, label: string) => {
  await expect(menuFilter(page, label).locator('[data-filter-problem="no-periods"]')).toBeVisible();
  await expect(menuFilter(page, label).getByRole("textbox")).toHaveCount(0);
});

/** A list as tall as its rows shows them all: nothing of it is left to scroll to. */
Then("the infinite table shows all its rows without scrolling", async ({ page }) => {
  await expect
    .poll(() => scrollBox(page).evaluate((box) => box.scrollHeight - box.clientHeight))
    .toBeLessThanOrEqual(1);
});

/** The grid's columns take the room there is: one that is not pinned is wider than the least it needs. */
Then("the {string} column is more than {int} pixels wide", async ({ page }, title: string, width: number) => {
  const header = infiniteTable(page).getByRole("columnheader", { name: title, exact: true });
  await expect.poll(async () => (await header.boundingBox())?.width ?? 0).toBeGreaterThan(width);
});

Then("the {string} column is {int} pixels wide", async ({ page }, title: string, width: number) => {
  const header = infiniteTable(page).getByRole("columnheader", { name: title, exact: true });
  await expect.poll(async () => Math.round((await header.boundingBox())?.width ?? 0)).toBe(width);
});

/* ------------------------- headers and row heights ------------------------- */

/**
 * A real drag of a column's HEADER, let go over another column's — its left half: the dragged column goes before
 * that one. The grid moves the column while the pointer moves, so it moves in steps, as a hand does.
 */
When(
  "I drag the header of the {string} column onto the {string} column",
  async ({ page }, title: string, target: string) => {
    const header = (name: string) =>
      infiniteTable(page).getByRole("columnheader", { name, exact: true }).getByTestId("table-column-title");
    const from = await settledBox(header(title));
    const to = await settledBox(infiniteTable(page).getByRole("columnheader", { name: target, exact: true }));
    const y = from.y + from.height / 2;
    await page.mouse.move(from.x + from.width / 2, y);
    await page.mouse.down();
    // Past the grid's drag threshold first, then to the place.
    await page.mouse.move(from.x + from.width / 2 - 8, y, { steps: 4 });
    await page.mouse.move(to.x + to.width / 4, y, { steps: 16 });
    await page.mouse.up();
  },
);

/** The grid's header, across its top: one line of titles is 36 pixels and the line under it. */
const headerHeight = async (page: Page): Promise<number> =>
  Math.round((await infiniteTable(page).locator(GRID_HEADER).boundingBox())?.height ?? 0);

Then("the header of the grid is {int} pixels tall", async ({ page }, height: number) => {
  await expect.poll(() => headerHeight(page)).toBe(height);
});

Then("the header of the grid is more than {int} pixels tall", async ({ page }, height: number) => {
  await expect.poll(() => headerHeight(page)).toBeGreaterThan(height);
});

const rowHeight = async (page: Page, key: string): Promise<number> =>
  Math.round((await tableRow(page, key).boundingBox())?.height ?? 0);

Then("the table row {string} is {int} pixels tall", async ({ page }, key: string, height: number) => {
  await expect.poll(() => rowHeight(page, key)).toBe(height);
});

/** With `wrapCells` a row is as tall as the longest of its cells. */
Then("the table row {string} is more than {int} pixels tall", async ({ page }, key: string, height: number) => {
  await expect.poll(() => rowHeight(page, key)).toBeGreaterThan(height);
});

Then("the table has no title", async ({ page }) => {
  await expect(infiniteTable(page)).toBeVisible();
  await expect(infiniteTable(page).getByTestId("table-title")).toHaveCount(0);
});

/** A filter of the bar that is a list of values: picking a chosen value again unpicks it; the list is closed afterwards. */
When("I pick {string} in the {string} filter above the table", async ({ page }, value: string, label: string) => {
  await infiniteTable(page)
    .getByTestId("table-bar-filter")
    .and(page.locator(`[data-column="${label}"]`))
    .getByRole("combobox")
    .click();
  await option(page, value).click();
  await closeDropdown(page);
});

/** Where the bar's filters and tools stand (`toolbarAlign`): at its right edge, or straight after the title. */
Then("the bar of the table is aligned {word}", async ({ page }, align: string) => {
  await expect(infiniteTable(page).getByTestId("table-bar")).toHaveAttribute("data-align", align);
});
