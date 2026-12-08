/**
 * The customize bar's own behaviour (doc/ADR/0026-customization-ux.md): what the edit banner says, the questions
 * asked before anything is lost, the dialogs' words, the reasons under a locked action, the files a view leaves as.
 * The steps that only USE the bar — choose a view, save it, edit for a role — are in views.steps.ts and roles.steps.ts.
 */
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { chooseOption, closeDropdown } from "../support/antd";
import { samplePeople, type DemoRole } from "@wirework/view-data-models-examples";
import {
  AUDIENCE,
  audienceOption,
  keptPage,
  lockedAction,
  openAdminSubmenu,
  pageAction,
  viewAction,
} from "../support/customize";
import { menuItem, popupMenuItems } from "../support/menu";

const { When, Then } = createBdd();

/* ------------------------------- the banner ------------------------------- */

Then("the edit banner says {string}", async ({ page }, text: string) => {
  await expect(page.getByTestId("edit-banner")).toContainText(text);
});

Then("the edit banner counts no changes", async ({ page }) => {
  await expect(page.getByTestId("pending-changes")).toHaveText("No changes yet");
});

/** Some changes unsaved — how many a removal or a move makes is the engine's business, not the banner's. */
Then("the edit banner counts unsaved changes", async ({ page }) => {
  await expect(page.getByTestId("pending-changes")).toHaveText(/^\d+ unsaved changes?$/);
});

/** How many the banner says are unsaved — what a question about losing them must say too. */
const unsavedCount = async (page: Page): Promise<number> =>
  Number.parseInt((await page.getByTestId("pending-changes").textContent()) ?? "", 10);

Then("the save button reads {string}", async ({ page }, label: string) => {
  await expect(page.getByTestId("page-save")).toHaveText(label);
});

Then("there is no edit banner", async ({ page }) => {
  await expect(page.getByTestId("edit-banner")).toHaveCount(0);
});

/** Discard, pressed — what follows (a question, or the edit ended) is for the next step to say. */
When("I press Discard in the edit banner", async ({ page }) => {
  await page.getByTestId("page-cancel").click();
});

/* ------------------------- asked before anything is lost ------------------------- */

const discardQuestion = (page: Page) => page.getByRole("dialog").filter({ hasText: "unsaved change" });

/** Asked, with the number the banner counts: "Discard 2 unsaved changes?". */
Then("I am asked to discard the unsaved changes", async ({ page }) => {
  const count = await unsavedCount(page);
  expect(count).toBeGreaterThan(0);
  await expect(discardQuestion(page)).toContainText(`Discard ${count} unsaved change${count === 1 ? "" : "s"}?`);
});

/** The view chosen in the list, with no answer given to whatever is asked. */
When("I pick the view {string} in the list", async ({ page }, name: string) => {
  await chooseOption(page, "page-view-select", name);
});

When("I keep editing", async ({ page }) => {
  await discardQuestion(page).getByRole("button", { name: "Keep editing" }).click();
  await expect(discardQuestion(page)).toHaveCount(0);
});

When("I discard the changes", async ({ page }) => {
  await discardQuestion(page).getByRole("button", { name: "Discard changes" }).click();
  await expect(discardQuestion(page)).toHaveCount(0);
});

/** The audience chosen, with no answer given to whatever is asked. */
When("I try to customize for {string}", async ({ page }, label: string) => {
  await chooseOption(page, AUDIENCE, label);
});

/** What an audience means, in the line under it in the list. */
Then("customizing for {string} is explained as {string}", async ({ page }, label: string, hint: string) => {
  const line = await audienceOption(page, label);
  await expect(line).toContainText(hint);
  await closeDropdown(page);
});

/* ------------------------------- the dialogs ------------------------------- */

When("I start deleting the view", async ({ page }) => {
  await viewAction(page, "view-delete");
});

const deleteDialog = (page: Page) => page.getByRole("dialog").filter({ hasText: "Delete the view" });

Then("the delete dialog names {string} and says it cannot be undone", async ({ page }, name: string) => {
  await expect(deleteDialog(page)).toContainText(`Delete the view “${name}”?`);
  await expect(deleteDialog(page)).toContainText("cannot be undone");
});

When("I keep the view", async ({ page }) => {
  await deleteDialog(page).getByRole("button", { name: "Keep it" }).click();
  await expect(deleteDialog(page)).toHaveCount(0);
});

When("I start saving the view as a new one", async ({ page }) => {
  await viewAction(page, "view-save-as");
  await expect(page.getByTestId("page-view-panel")).toHaveAttribute("data-panel", "save-as");
});

Then("the dialog says the new view is saved for {string}", async ({ page }, audience: string) => {
  await expect(page.getByTestId("view-audience")).toHaveText(`Saved for: ${audience}`);
});

/** The name the dialog offers: the shown view's with "-copy" — focused, to be typed over. */
Then("the name offered is {string}", async ({ page }, name: string) => {
  await expect(page.getByTestId("view-name")).toHaveValue(name);
  await expect(page.getByTestId("view-name")).toBeFocused();
});

Then("the view name field is marked invalid", async ({ page }) => {
  await expect(page.getByTestId("view-name")).toHaveAttribute("aria-invalid", "true");
});

const downloadedView = new WeakMap<Page, { name: string; text: string }>();

When("I download the shared view", async ({ page }) => {
  const waiting = page.waitForEvent("download");
  await page.getByTestId("view-download").click();
  const download = await waiting;
  const chunks: Buffer[] = [];
  // Boundary cast: a Readable yields `any`; a download's stream yields bytes.
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  downloadedView.set(page, { name: download.suggestedFilename(), text: Buffer.concat(chunks).toString("utf8") });
});

Then(
  "the downloaded view file is {string} and holds the view {string}",
  async ({ page }, fileName: string, view: string) => {
    const file = downloadedView.get(page);
    expect(file?.name).toBe(fileName);
    expect(JSON.parse(file?.text ?? "")).toMatchObject({ kind: "wirework-page-view", name: view });
  },
);

Then("the import button reads {string}", async ({ page }, label: string) => {
  await expect(page.getByTestId("page-import-apply")).toHaveText(label);
});

Then("the edit banner says nothing of a copy", async ({ page }) => {
  await expect(page.getByTestId("edit-banner")).toBeVisible();
  await expect(page.getByTestId("edit-banner-note")).toHaveCount(0);
});

/* ------------------------- the keyboard's place ------------------------- */

Then("the edit banner holds the keyboard's focus", async ({ page }) => {
  await expect(page.getByTestId("edit-banner")).toBeFocused();
});

Then("Edit layout holds the keyboard's focus", async ({ page }) => {
  await expect(page.getByTestId("page-edit")).toBeFocused();
});

When("I type the name {string} and press Enter", async ({ page }, name: string) => {
  await page.getByTestId("view-name").fill(name);
  await page.getByTestId("view-name").press("Enter");
});

When("I press Escape in the import dialog", async ({ page }) => {
  await expect(page.getByTestId("page-view-panel")).toHaveAttribute("data-panel", "import");
  await page.getByTestId("view-name").press("Escape");
});

When("I press Escape in the dialog", async ({ page }) => {
  await page.getByTestId("view-name").press("Escape");
});

/* ------------------------- what ends an edit from outside ------------------------- */

/** An item of the application's menu pressed — the page left, unless something asks first. */
When("I press {string} in the menu", async ({ page }, key: string) => {
  await menuItem(page, key).click();
});

/** "Sign in as" chosen, with no answer given to whatever is asked. */
When("I try to sign in as {string}", async ({ page }, person: string) => {
  const who = samplePeople[person as DemoRole]; // The boundary: the scenario names one of the demo's people.
  if (who === undefined) throw new Error(`Unknown person "${person}"`);
  await chooseOption(page, "sign-in-as", who.name, "prefix");
});

When("I start importing a view", async ({ page }) => {
  await viewAction(page, "view-import");
});

Then("the delete dialog says the unsaved changes are discarded too", async ({ page }) => {
  await expect(deleteDialog(page)).toContainText(/the \d+ unsaved changes of your open edit are discarded/);
});

Then("the audience list is labelled {string}", async ({ page }, label: string) => {
  await expect(page.getByTestId("edit-target").locator("label")).toHaveText(label);
});

/* --------------------------- importing a page file --------------------------- */

When("I open the import dialog", async ({ page }) => {
  await pageAction(page, "page-import-open");
  await expect(page.getByTestId("page-import-panel")).toBeVisible();
});

When("I paste the kept page into the import dialog", async ({ page }) => {
  await page.getByTestId("page-import-json").fill(await keptPage(page));
});

Then("the import button is not offered yet", async ({ page }) => {
  await expect(page.getByTestId("page-import-apply")).toBeDisabled();
  await expect(page.getByTestId("page-import-summary")).toHaveCount(0);
});

Then("the import button is offered as a destructive action", async ({ page }) => {
  await expect(page.getByTestId("page-import-apply")).toBeEnabled();
  await expect(page.getByTestId("page-import-apply")).toHaveClass(/ant-btn-dangerous/);
});

/* ---------------------------- a reason for a lock ---------------------------- */

const VIEW_ACTIONS: Record<string, string> = {
  "Save as": "view-save-as",
  Rename: "view-rename",
  Share: "view-share",
  Import: "view-import",
  Delete: "view-delete",
};

Then("the view action {string} is locked: {string}", async ({ page }, action: string, reason: string) => {
  const testId = VIEW_ACTIONS[action];
  if (testId === undefined)
    throw new Error(`No view action "${action}" (actions: ${Object.keys(VIEW_ACTIONS).join(", ")})`);
  await lockedAction(page, "view", testId, new RegExp(reason));
});

/* ------------------------------ the one menu ------------------------------ */

/** The menu's button is three dots and no word; what it is called is for a screen reader. */
Then("the actions of the view are behind three dots, named {string}", async ({ page }, name: string) => {
  const button = page.getByTestId("view-actions");
  await expect(button).toHaveText("");
  await expect(button).toHaveAccessibleName(name);
  await expect(page.getByTestId("page-actions")).toHaveCount(0);
});

/** Not an administrator: the menu holds what is done with a view, and nothing of the page under it. */
Then("the actions of the view have no {string} submenu", async ({ page }, submenu: string) => {
  await page.getByTestId("view-actions").click();
  const open = page.getByRole("menuitem").filter({ has: page.getByTestId("view-save-as") });
  await expect(open).toBeVisible();
  await expect(page.getByTestId("view-admin")).toHaveCount(0);
  // (Every line of a menu that popped up — the application's own menu beside the page is not one.)
  await expect(popupMenuItems(page, submenu)).toHaveCount(0);
  await expect(page.getByTestId("page-export-open")).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(open).toBeHidden();
});

/** What is done with the page itself is one level down: the submenu's own lines, read while it is open. */
Then("the {string} submenu of the actions offers {string}", async ({ page }, submenu: string, labels: string) => {
  const title = page.getByRole("menuitem").filter({ has: page.getByTestId("view-admin") });
  await openAdminSubmenu(page, async () => {
    await expect(title).toHaveText(submenu, { timeout: 2000 });
    for (const label of labels.split(", ")) {
      await expect(page.getByRole("menuitem").filter({ hasText: label })).toBeVisible({ timeout: 2000 });
    }
  });
  await page.keyboard.press("Escape");
  await expect(title).toBeHidden();
});
