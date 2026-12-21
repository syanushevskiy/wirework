/**
 * Page views: the list of a page's prebuilt and own views, choosing one, Save as, Rename, Delete, Share and Import —
 * and Export page, the whole shared page as a file (doc/ADR/0011-pages-as-code.md).
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { chooseOption, closeDropdown, dropdown, option } from "../support/antd";
import { discardingChanges, keepPage, keptPage, lockedAction, pageAction, viewAction } from "../support/customize";

const { Given, When, Then } = createBdd();

/* ------------- views saved under another data format (doc/ADR/0017-versioning-and-upgrades.md) ------------- */

/** What the server "has stored" as the user's views, put there before the application starts (host/app-state.ts). */
const savedViews = (page: Page, document: unknown) =>
  page.addInitScript((saved) => {
    (window as Window & { wireworkSavedViews?: unknown }).wireworkSavedViews = saved;
  }, document);

/** A document frozen when the application was at that format (e2e/fixtures/formats/<n>/saved-views.json). The suite runs in e2e/. */
Given("my saved views are from data format {int}", async ({ page }, format: number) => {
  const file = join("fixtures", "formats", String(format), "saved-views.json");
  await savedViews(page, JSON.parse(readFileSync(file, "utf8")));
});

Given("my saved views were saved by a newer version of the application", async ({ page }) => {
  await savedViews(page, { versions: { wirework: 99 }, pages: { settings: { view: "from-the-future" } } });
});

Then("the page says my own views were not applied: {string}", async ({ page }, reason: string) => {
  await expect(page.getByTestId("overlay-ignored")).toContainText(reason);
});

/** Locked, and saying why IN SIGHT beside the button — the text a screen reader reads as its description. */
Then("the page cannot be edited because {string}", async ({ page }, reason: string) => {
  const edit = page.getByTestId("page-edit");
  await expect(edit).toBeDisabled();
  await expect(page.getByTestId("edit-lock-reason")).toBeVisible();
  await expect(page.getByTestId("edit-lock-reason")).toHaveText(new RegExp(reason));
  const described = await edit.getAttribute("aria-describedby");
  await expect(page.getByTestId("edit-lock-reason")).toHaveAttribute("id", described ?? "(no aria-describedby)");
});

/** The choice is made in the list; whether the page follows is for the next step to say. */
When("I try to choose the view {string}", async ({ page }, name: string) => {
  await discardingChanges(page, () => chooseOption(page, "page-view-select", name));
});

/* ------------------------------- the list ------------------------------- */

When("I choose the view {string}", async ({ page }, name: string) => {
  await discardingChanges(page, () => chooseOption(page, "page-view-select", name));
  await expect(page.getByTestId("page")).toHaveAttribute("data-view", name);
});

/** The list's entry for a view carries its kind beside the name: "prebuilt" or "mine". */
Then("the view list offers {string} as {string}", async ({ page }, name: string, kind: string) => {
  await page.getByTestId("page-view-select").click();
  await expect(dropdown(page)).toBeVisible();
  await expect(option(page, name)).toContainText(kind);
  await closeDropdown(page);
});

Then("the view list does not offer {string}", async ({ page }, name: string) => {
  await page.getByTestId("page-view-select").click();
  await expect(dropdown(page)).toBeVisible();
  await expect(option(page, name)).toHaveCount(0);
  await closeDropdown(page);
});

/** The page shows the view, and the list says what kind it is. */
Then("the page uses the {string} view, which is {string}", async ({ page }, name: string, kind: string) => {
  await expect(page.getByTestId("page")).toHaveAttribute("data-view", name);
  await expect(page.getByTestId("page-view-kind")).toHaveText(kind);
});

/** The list is out of reach, and says why: the page is everyone's, and shows its default. */
Then("no view can be chosen", async ({ page }) => {
  await expect(page.getByTestId("page-view-select")).toHaveClass(/disabled/);
  await expect(page.locator('[data-testid="page-views"] [data-reason]')).toHaveAttribute(
    "data-reason",
    /customizing for everyone/,
  );
});

Then("views cannot be saved", async ({ page }) => {
  await lockedAction(page, "view", "view-save-as", /permissions/);
  await lockedAction(page, "view", "view-import", /permissions/);
});

/* ------------------------------- the dialog ------------------------------- */

/** Type the name and press the dialog's button; a refusal leaves it open (see "the view panel says"). */
async function nameAndApply(page: Page, name: string) {
  await page.getByTestId("view-name").fill(name);
  await page.getByTestId("view-apply").click();
}

/** What a view action opened: its dialog, of its kind. */
const dialogOf = (page: Page, kind: string) =>
  expect(page.getByTestId("page-view-panel")).toHaveAttribute("data-panel", kind);

/**
 * Open the view dialog of this kind — or, when it is OPEN already (a name was refused, and the dialog said why),
 * go on in it, as a person retypes in the field in front of them. A dialog of another kind is cancelled first.
 */
async function viewDialog(page: Page, kind: string, action: string): Promise<void> {
  const open = page.getByTestId("page-view-panel");
  if ((await open.count()) > 0) {
    if ((await open.getAttribute("data-panel")) === kind) return;
    await page.keyboard.press("Escape");
    await expect(open).toHaveCount(0);
  }
  await viewAction(page, action);
  await dialogOf(page, kind);
}

/** Done: the dialog closes, and a toast says what was done. */
const confirmed = async (page: Page, text: string) => {
  await expect(page.getByTestId("page-view-panel")).toHaveCount(0);
  await expect(page.locator(".ant-message").getByText(text)).toBeVisible();
};

When("I save the view as {string}", async ({ page }, name: string) => {
  await viewDialog(page, "save-as", "view-save-as");
  await nameAndApply(page, name);
});

When("I rename the view to {string}", async ({ page }, name: string) => {
  await viewDialog(page, "rename", "view-rename");
  await nameAndApply(page, name);
});

/** Delete asks first, naming the view; the step confirms, and a toast says it is gone. */
When("I delete the view", async ({ page }) => {
  await viewAction(page, "view-delete");
  const dialog = page.getByRole("dialog").filter({ hasText: "Delete the view" });
  await expect(dialog).toContainText("cannot be undone");
  await dialog.getByRole("button", { name: "Delete view" }).click();
  await expect(page.locator(".ant-message").getByText(/^Deleted the view/)).toBeVisible();
});

When("I share the view", async ({ page }) => {
  await viewDialog(page, "share", "view-share");
});

Then("a toast confirms {string}", async ({ page }, text: string) => {
  await confirmed(page, text);
});

const literally = (fragment: string) => new RegExp(fragment.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

Then("the shared view JSON contains {string}", async ({ page }, fragment: string) => {
  await expect(page.getByTestId("view-json")).toHaveValue(literally(fragment));
});

/**
 * What a container holds is the page's configuration, not the view's — until the view has a layout of its own inside
 * it: then the file carries that too (doc/ADR/0006-page-views.md, "The file").
 */
Then("the shared view JSON does not contain {string}", async ({ page }, fragment: string) => {
  await expect(page.getByTestId("view-json")).not.toHaveValue(literally(fragment));
});

/** A shared view's file as text, kept through the scenario: a fresh opening of a page is a colleague's browser. */
const keptViews = new WeakMap<Page, string>();

/** Copied, as a person takes it away — and the dialog closed, as they would close it. */
When("I keep the shared view", async ({ page }) => {
  keptViews.set(page, await page.getByTestId("view-json").inputValue());
  await page.getByTestId("view-apply").click();
  await expect(page.getByTestId("page-view-panel")).toHaveCount(0);
});

/** The kept file pasted and imported under a name; a refusal leaves the dialog open (see "the view panel says"). */
When("I import the kept view as {string}", async ({ page }, name: string) => {
  await viewDialog(page, "import", "view-import");
  await page.getByTestId("view-json").fill(keptViews.get(page) ?? "");
  await nameAndApply(page, name);
});

/** Paste a view file (the step's doc string) and import it under the file's own name. */
When("I import the view:", async ({ page }, json: string) => {
  await viewDialog(page, "import", "view-import");
  await page.getByTestId("view-json").fill(json);
  await page.getByTestId("view-apply").click();
});

/** The same, under a name of my own. */
When("I import the view as {string}:", async ({ page }, name: string, json: string) => {
  await viewDialog(page, "import", "view-import");
  await page.getByTestId("view-json").fill(json);
  await nameAndApply(page, name);
});

Then("the view panel says {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("view-problem")).toContainText(text);
});

Then("the view panel is closed", async ({ page }) => {
  await expect(page.getByTestId("page-view-panel")).toHaveCount(0);
});

/* ------------------------------- export ------------------------------- */

When("I export the page", async ({ page }) => {
  await pageAction(page, "page-export-open");
  await expect(page.getByTestId("page-export-panel")).toBeVisible();
});

Then("the exported page JSON contains {string}", async ({ page }, fragment: string) => {
  await expect(page.getByTestId("page-export-json")).toHaveValue(literally(fragment));
});

/** The user's own views never travel with the page: the file is the SHARED page. */
Then("the exported page JSON does not contain {string}", async ({ page }, fragment: string) => {
  await expect(page.getByTestId("page-export-json")).not.toHaveValue(literally(fragment));
});

/**
 * The download: the browser's, caught as an event. The step keeps the file
 * for the assertion that follows, on the page object (one scenario is one
 * page).
 */
const downloaded = new WeakMap<Page, { name: string; text: string }>();

When("I download the exported page", async ({ page }) => {
  const waiting = page.waitForEvent("download");
  await page.getByTestId("page-export-download").click();
  const download = await waiting;
  const chunks: Buffer[] = [];
  // Boundary cast: a Readable yields `any`; a download's stream yields bytes.
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  downloaded.set(page, { name: download.suggestedFilename(), text: Buffer.concat(chunks).toString("utf8") });
});

Then(
  "the downloaded file is {string} and holds the page {string}",
  async ({ page }, fileName: string, pageName: string) => {
    const file = downloaded.get(page);
    expect(file?.name).toBe(fileName);
    expect(JSON.parse(file?.text ?? "")).toMatchObject({ kind: "wirework-page", version: 1, page: pageName });
  },
);

When("I close the export panel", async ({ page }) => {
  await page.getByTestId("page-export-close").click();
});

Then("the export panel is closed", async ({ page }) => {
  await expect(page.getByTestId("page-export-panel")).toHaveCount(0);
});

/* ------------------------------- import ------------------------------- */

/** Copied, as a person takes it away — and the dialog closed, as they would close it. */
When("I keep the exported page", async ({ page }) => {
  keepPage(page, await page.getByTestId("page-export-json").inputValue());
  await page.getByTestId("page-export-close").click();
  await expect(page.getByTestId("page-export-panel")).toHaveCount(0);
});

/** Paste a page file into the import panel; what the panel makes of it is for the next step to say. */
async function pasteToImport(page: Page, text: string) {
  // A file refused leaves the dialog open, saying why: the next one is pasted into it.
  if ((await page.getByTestId("page-import-panel").count()) === 0) {
    await discardingChanges(page, () => pageAction(page, "page-import-open"));
  }
  await expect(page.getByTestId("page-import-panel")).toBeVisible();
  await page.getByTestId("page-import-json").fill(text);
}

When("I try to import the kept page", async ({ page }) => {
  await pasteToImport(page, await keptPage(page));
});

When("I try to import the page:", async ({ page }, json: string) => {
  await pasteToImport(page, json);
});

/** The panel says what a file that would go in holds: its views, its roles, how many widget templates. */
Then("the import panel says the file holds {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("page-import-summary")).toContainText(text);
});

/** Refused with the reason, and Import not on offer. */
Then("the import is refused: {string}", async ({ page }, reason: string) => {
  await expect(page.getByTestId("page-import-problem")).toContainText(reason);
  await expect(page.getByTestId("page-import-apply")).toBeDisabled();
});

/** Import: the panel closes once the page is replaced. */
When("I import the page", async ({ page }) => {
  await page.getByTestId("page-import-apply").click();
  await expect(page.getByTestId("page-import-panel")).toHaveCount(0);
});

/** Locked, and saying why in the line under the action. */
Then("the page cannot be imported", async ({ page }) => {
  await lockedAction(page, "page", "page-import-open", /permissions/);
});

Then("the page cannot be exported", async ({ page }) => {
  await lockedAction(page, "page", "page-export-open", /permissions/);
});
