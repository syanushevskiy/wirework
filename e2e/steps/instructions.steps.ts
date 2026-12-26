/**
 * "Export AI instructions…" (doc/ADR/0032-ai-instructions.md): the text an administrator hands to an AI assistant
 * with what they want changed on the page — and the way its answer comes back, which is Import's. The steps play
 * the assistant themselves: they take the page file out of the instructions, change it as the scenario says, and
 * keep it for `I try to import the kept page`.
 */
import { expect, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { keepPage, lockedAction, pageAction } from "../support/customize";

const { When, Then } = createBdd();

const panel = (page: Page) => page.getByTestId("page-ai-panel");
const text = (page: Page) => page.getByTestId("page-ai-text");

When("I export the AI instructions", async ({ page }) => {
  await pageAction(page, "page-ai-open");
  await expect(panel(page)).toBeVisible();
  // The text is long: it is there once the page it ends with is.
  await expect(text(page)).toHaveValue(/## The page to change: /);
});

/** The instructions hold a text — read from the field's value, never its pages of rendering. */
const holds = (page: Page, fragment: string): Promise<boolean> =>
  text(page).evaluate((field, wanted) => (field as HTMLTextAreaElement).value.includes(wanted), fragment);

Then("the AI instructions contain {string}", async ({ page }, fragment: string) => {
  await expect.poll(() => holds(page, fragment), { message: `the instructions contain ${fragment}` }).toBe(true);
});

Then("the AI instructions do not contain {string}", async ({ page }, fragment: string) => {
  await expect
    .poll(() => holds(page, fragment), { message: `the instructions do not contain ${fragment}` })
    .toBe(false);
});

/** Every widget of the application described in full — not only the ones the page uses. */
When("I ask the AI instructions to describe every widget", async ({ page }) => {
  await page.getByTestId("page-ai-all").check();
  await expect(panel(page)).toHaveAttribute("data-all", "true");
});

const downloaded = new WeakMap<Page, { name: string; text: string }>();

When("I download the AI instructions", async ({ page }) => {
  const waiting = page.waitForEvent("download");
  await page.getByTestId("page-ai-download").click();
  const download = await waiting;
  const chunks: Buffer[] = [];
  // Boundary cast: a Readable yields `any`; a download's stream yields bytes.
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  downloaded.set(page, { name: download.suggestedFilename(), text: Buffer.concat(chunks).toString("utf8") });
});

Then("the downloaded instructions are {string} and begin {string}", async ({ page }, name: string, start: string) => {
  const file = downloaded.get(page);
  expect(file?.name).toBe(name);
  expect(file?.text.startsWith(start)).toBe(true);
  // What was downloaded is what the dialog shows.
  expect(file?.text).toBe(await text(page).inputValue());
});

When("I close the AI instructions", async ({ page }) => {
  await page.getByTestId("page-ai-close").click();
  await expect(panel(page)).toHaveCount(0);
});

/** Locked, and saying why in the line under the action. */
Then("the AI instructions cannot be exported", async ({ page }) => {
  await lockedAction(page, "page", "page-ai-open", /permissions/);
});

/**
 * The ASSISTANT's part, played by the suite: the page file is the last JSON block of the instructions; one text in
 * it is changed to another — it must be there, or the scenario asks for a change that changes nothing — and the
 * result is kept as the answer an administrator brings back. The dialog is closed, as they would close it.
 */
When(
  "an assistant answers the AI instructions with the page, {string} changed to {string}",
  async ({ page }, from: string, to: string) => {
    const instructions = await text(page).inputValue();
    const start = instructions.lastIndexOf("```json\n");
    const file = instructions.slice(start + "```json\n".length, instructions.lastIndexOf("\n```"));
    expect(JSON.parse(file)).toMatchObject({ kind: "wirework-page" });
    expect(file.includes(from), `the page file holds ${from}`).toBe(true);
    keepPage(page, file.replace(from, to));
    await page.getByTestId("page-ai-close").click();
    await expect(panel(page)).toHaveCount(0);
  },
);
