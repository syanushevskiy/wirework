/** The application around the pages: navigation, the console, the fake servers, the panels, the state inspector, boot validation. */
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { requests, type Console } from "../support/console";
import { audienceOption, chooseAudience, closeDropdown } from "../support/customize";
import { menuItem } from "../support/menu";
import { live, PAGE_PATHS } from "../support/page";
import { applyEditor, configurationEditor, editStateJson, stateJson } from "../support/state";

const { Given, When, Then } = createBdd();

/* ---------------------------- navigation ---------------------------- */

/** A fresh load of the page's own address: the application starts over, nothing of another page ran. */
Given("I open the {string} page", async ({ page }, name: string) => {
  const path = PAGE_PATHS[name];
  if (path === undefined) throw new Error(`Unknown page "${name}" (pages: ${Object.keys(PAGE_PATHS).join(", ")})`);
  await page.goto(path);
  await expect(page.getByTestId("page")).toHaveAttribute("data-page", name);
});

/** A fresh load of an address that is not in the menu, e.g. "/demo/runs/123456". */
Given("I open the address {string}", async ({ page }, path: string) => {
  await page.goto(path);
});

/** No reload: the menu — the page's own data starts over, the application's global state stays. */
When("I switch to the {string} page", async ({ page }, name: string) => {
  await menuItem(page, name).click();
  await expect(page.getByTestId("page")).toHaveAttribute("data-page", name);
});

/** The browser's own reload: the application starts over; what the browser keeps (local storage) stays. */
When("I reload the page", async ({ page }) => {
  await page.reload();
  await expect(page.getByTestId("page")).toBeVisible();
});

/** The WINDOW scrolled by the wheel, the pointer over the page's left column (no scroll box of a widget's own there). */
When("I scroll the page down {int} pixels", async ({ page }, by: number) => {
  await page.locator(".pg-side").hover({ position: { x: 20, y: 20 } });
  await page.mouse.wheel(0, by);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

Then("the {string} page is shown", async ({ page }, name: string) => {
  await expect(page.getByTestId("page")).toHaveAttribute("data-page", name);
});

Then("the address is {string}", async ({ page }, path: string) => {
  await expect(page).toHaveURL((url) => url.pathname === path);
});

When("I go back in the browser", async ({ page }) => {
  await page.goBack();
});

/* ------------------------------ console ------------------------------ */

/** The browser console: `wirework.devtools(...)` — turning it on or off reloads the page. */
When("I run {string} in the console", async ({ page }, command: string) => {
  const reloads = /devtools\((true|false)\)/.test(command);
  const reloaded = reloads ? page.waitForEvent("load") : Promise.resolve();
  await page.evaluate(command);
  await reloaded;
  await expect(live(page)).toBeVisible();
});

Then("{string} in the console answers {string}", async ({ page }, command: string, answer: string) => {
  expect(await page.evaluate(command)).toBe(answer);
});

/* ---------------------------- fake servers ---------------------------- */

/**
 * The fake servers keep every answer back until "the server has had time to
 * answer" — so a scenario can look at a page as it is BEFORE its data
 * arrives (a loading label, an empty table) without racing the answer.
 * Say it before opening the page.
 */
Given("the server is slow to answer", async ({ page }) => {
  await page.addInitScript(() => {
    (window as Console).wireworkHoldAnswers = true;
  });
});

/**
 * Everything asked of the fake servers so far has been answered — a FACT the
 * application reports (`wirework.requests()`), not a sleep: for asserting
 * what arrived, and what must NOT have. Answers a scenario held are let
 * through first.
 */
When("the server has had time to answer", async ({ page }) => {
  await page.evaluate(() => (window as Console).wirework?.releaseAnswers());
  await expect
    .poll(() => requests(page), { message: "the fake servers still have a request in flight" })
    .toMatchObject({ pending: 0 });
});

/* ---------------------------- user overlay ---------------------------- */

/**
 * On a demo page the SESSION's answer says where edits go — it puts the overlay on for a QA, off for an admin
 * (use-playground.ts) — so a toggle made before it answered would be undone: the steps wait for who is signed in
 * (`data-person` beside "Signed in as"). The builder has no session to wait for.
 */
async function signedIn(page: Page): Promise<void> {
  const signIn = page.locator(".pg-sign-in");
  if ((await signIn.count()) > 0) await expect(signIn).not.toHaveAttribute("data-person", "");
}

/**
 * The user's own overlay OFF: the page is customized for "Everyone" — the shared page (doc/ADR/0026: one choice,
 * "Customizing for", in place of the overlay switch and the role).
 */
When("I disable the user overlay", async ({ page }) => {
  await signedIn(page);
  await chooseAudience(page, "Everyone");
});

When("I enable the user overlay", async ({ page }) => {
  await signedIn(page);
  await chooseAudience(page, "Only me");
});

/** Nothing to personalise yet: "Only me" is offered, out of reach, and says why; the page is everyone's. */
Then("the user overlay is not available", async ({ page }) => {
  await expect(page.getByTestId("edit-target")).not.toHaveAttribute("data-audience", "me");
  const me = await audienceOption(page, "Only me");
  await expect(me).toHaveAttribute("aria-disabled", "true");
  await expect(me).toContainText("Add a widget first");
  await closeDropdown(page);
});

Then("the user overlay is available and off", async ({ page }) => {
  await expect(page.getByTestId("edit-target")).not.toHaveAttribute("data-audience", "me");
  const me = await audienceOption(page, "Only me");
  await expect(me).not.toHaveAttribute("aria-disabled", "true");
  await closeDropdown(page);
});

Then("the page can be edited", async ({ page }) => {
  await expect(page.getByTestId("page-edit")).toBeEnabled();
});

/** Global state at work: app.permissions.editPages is false. */
Then("the page cannot be edited", async ({ page }) => {
  await expect(page.getByTestId("page-edit")).toBeDisabled();
});

/* ------------------------------- panels ------------------------------- */

When("I expand the {string} panel", async ({ page }, name: string) => {
  await page.getByTestId(`panel-${name}-toggle`).click();
  await expect(page.getByTestId(`panel-${name}`)).toHaveAttribute("data-state", "open");
});

Then("the {string} panel is collapsed", async ({ page }, name: string) => {
  await expect(page.getByTestId(`panel-${name}`)).toHaveAttribute("data-state", "closed");
});

/* --------------------------- state inspector --------------------------- */

/**
 * Data for a scenario, put into the store the way a person would: through
 * the state inspector. A page starts without other pages' data (the builder
 * with none at all), so a scenario that needs rows says which — as JSON in
 * the step's doc string.
 */
Given("the store holds at {string}:", async ({ page }, path: string, json: string) => {
  await editStateJson(page, path, JSON.parse(json));
});

/** An edit the inspector is expected to refuse — follow it with "the state error is shown". */
When("I try to put into the store at {string}:", async ({ page }, path: string, json: string) => {
  await editStateJson(page, path, JSON.parse(json), false);
});

/** Every editor of the panel, read as one text: a page's data and views, the settings and the session alike. */
Then("the state JSON contains {string}", async ({ page }, fragment: string) => {
  await expect.poll(() => stateJson(page)).toContain(fragment);
});

Then("the state JSON does not contain {string}", async ({ page }, fragment: string) => {
  await expect.poll(() => stateJson(page)).not.toContain(fragment);
});

const stateEditor = (page: Page, key: string) =>
  page.getByTestId("state-editor").and(page.locator(`[data-section="${key}"]`));

Then("the state editor {string} contains {string}", async ({ page }, key: string, fragment: string) => {
  await expect.poll(() => stateEditor(page, key).inputValue()).toContain(fragment);
});

Then("the state editor {string} does not contain {string}", async ({ page }, key: string, fragment: string) => {
  await expect.poll(() => stateEditor(page, key).inputValue()).not.toContain(fragment);
});

Then("the state panel has {int} editor(s)", async ({ page }, count: number) => {
  await expect(page.getByTestId("state-editor")).toHaveCount(count);
});

When("I edit the state JSON setting {string} to {int}", async ({ page }, path: string, value: number) => {
  await editStateJson(page, path, value);
});

When("I edit the state JSON setting {string} to {string}", async ({ page }, path: string, value: string) => {
  await editStateJson(page, path, value);
});

/** The whole text of the page's views editor replaced — an edit the inspector is expected to refuse. */
When("I replace the state JSON with {string}", async ({ page }, text: string) => {
  const editor = await configurationEditor(page);
  await editor.fill(text);
  await applyEditor(page, editor, false);
});

Then("the state error is shown", async ({ page }) => {
  await expect(page.getByTestId("state-error")).toBeVisible();
});

/* -------------------------- boot and validation -------------------------- */

Then("all {int} broken widget definitions were rejected", async ({ page }, count: number) => {
  const rejected = page.getByTestId("registration-report").locator('li[data-rejected="true"]');
  await expect(rejected).toHaveCount(count);
});

Then("the boot validation status is {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("validation-status")).toHaveText(text);
});

/** A line of the validation panel (expand it first). */
Then("the validation report mentions {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("validation-report")).toContainText(text);
});

/** Warnings shown above a page that renders, but not as designed. */
Then("the page warns {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("page-warnings")).toContainText(text);
});

Then("the page shows no warnings", async ({ page }) => {
  await expect(page.getByTestId("page-warnings")).toHaveCount(0);
});
