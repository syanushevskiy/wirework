/**
 * The DOCUMENT widget of the demo's page "AI instructions" (`ai-document`, the page's own piece): a Markdown text
 * drawn to be read, its sections listed, a Copy and a Download — and the page's button that saves the catalog. What
 * a download holds is read from the file the browser was handed, never from the page.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { expect, type Locator, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import { live } from "../support/page";

const { When, Then } = createBdd();

/** The document by the name its page gives it (a region so named). */
const documentNamed = (page: Page, name: string) =>
  live(page)
    .getByTestId("document")
    .and(page.getByRole("region", { name, exact: true }));
const textOf = (page: Page, name: string) => documentNamed(page, name).getByTestId("document-text");
const headingOf = (page: Page, name: string, title: string) =>
  textOf(page, name).getByRole("heading", { name: title, exact: true });

/** A heading drawn in the text, by its words (its `code` words among them, without their marks). */
Then("the document {string} shows the heading {string}", async ({ page }, name: string, title: string) => {
  await expect(headingOf(page, name, title)).toHaveCount(1);
});

/** The text as it is READ holds these words — asked of the page itself: the text is long. */
Then("the document {string} reads {string}", async ({ page }, name: string, fragment: string) => {
  await expect
    .poll(() => textOf(page, name).evaluate((box, wanted) => (box.textContent ?? "").includes(wanted), fragment), {
      message: `the document reads ${fragment}`,
    })
    .toBe(true);
});

Then("the document {string} lists the sections {string}", async ({ page }, name: string, titles: string) => {
  await expect(documentNamed(page, name).getByTestId("document-section")).toHaveText(titles.split(", "));
});

When("I jump to the section {string} of the document {string}", async ({ page }, title: string, name: string) => {
  await documentNamed(page, name).getByTestId("document-section").filter({ hasText: title }).click();
});

/** The heading stands at the top of the box the text is read in — the box has scrolled to it. */
Then(
  "the heading {string} of the document {string} is at the top of its text",
  async ({ page }, title: string, name: string) => {
    const top = async (locator: Locator) => (await locator.boundingBox())?.y ?? Number.NaN;
    await expect
      .poll(async () => Math.round((await top(headingOf(page, name, title))) - (await top(textOf(page, name)))))
      .toBeLessThan(40);
    await expect
      .poll(async () => Math.round((await top(headingOf(page, name, title))) - (await top(textOf(page, name)))))
      .toBeGreaterThanOrEqual(0);
  },
);

Then(
  "the heading {string} of the document {string} holds the keyboard's focus",
  async ({ page }, title: string, name: string) => {
    await expect(headingOf(page, name, title)).toBeFocused();
  },
);

Then("the document {string} has more than {int} characters", async ({ page }, name: string, count: number) => {
  await expect
    .poll(async () => Number(await documentNamed(page, name).getAttribute("data-characters")))
    .toBeGreaterThan(count);
});

/** The file the browser was last handed on this page: its name and what is in it. */
const saved = new WeakMap<Page, { name: string; text: string }>();

async function saving(page: Page, press: () => Promise<void>): Promise<void> {
  const waiting = page.waitForEvent("download");
  await press();
  const download = await waiting;
  const chunks: Buffer[] = [];
  // Boundary cast: a Readable yields `any`; a download's stream yields bytes.
  for await (const chunk of await download.createReadStream()) chunks.push(chunk as Buffer);
  saved.set(page, { name: download.suggestedFilename(), text: Buffer.concat(chunks).toString("utf8") });
}

When("I download the document {string}", async ({ page }, name: string) => {
  await saving(page, () => documentNamed(page, name).getByTestId("document-download").click());
});

/** A button of the page whose press hands the browser a file. */
When("I save a file with the button {string}", async ({ page }, label: string) => {
  await saving(page, () => live(page).getByRole("button", { name: label, exact: true }).click());
});

Then("the file saved is {string} and begins {string}", async ({ page }, name: string, start: string) => {
  const file = saved.get(page);
  expect(file?.name).toBe(name);
  expect(file?.text.startsWith(start)).toBe(true);
});

Then("the file saved holds {string}", async ({ page }, fragment: string) => {
  expect(saved.get(page)?.text.includes(fragment), `the file holds ${fragment}`).toBe(true);
});

/** What was saved is the text the document shows: as long as the document says its text is. */
Then("the file saved is the text of the document {string}", async ({ page }, name: string) => {
  expect(saved.get(page)?.text.length).toBe(Number(await documentNamed(page, name).getAttribute("data-characters")));
});

/**
 * What the running application gives is what the build wrote: the file saved is, to the letter, a file of the
 * repository (`doc/ai/…`, written by `pnpm ai:instructions` and held current by `pnpm ai:check`).
 */
Then("the file saved is the repository's {string}", async ({ page }, file: string) => {
  // The suite runs in `e2e/`: the repository is the folder above.
  const written = await readFile(path.resolve(process.cwd(), "..", file), "utf8");
  expect(
    saved.get(page)?.text === written,
    `the file saved is ${file}, to the letter (stale? run pnpm ai:instructions)`,
  ).toBe(true);
});

Then("the file saved does not hold {string}", async ({ page }, fragment: string) => {
  const file = saved.get(page);
  expect(file, "a file was saved").toBeDefined();
  expect(file?.text.includes(fragment), `the file does not hold ${fragment}`).toBe(false);
});

/**
 * What this page was asked to copy, kept IN THE PAGE: the machine's clipboard is shared by every worker of a run —
 * another scenario reads it —, so the scenario's copy never reaches it. The page's `writeText` is stood in for
 * before the press; the widget is told the copy went well, as the browser would tell it.
 */
declare global {
  interface Window {
    wireworkCopied?: string;
  }
}

const standInForClipboard = (page: Page, refuses: boolean) =>
  page.evaluate((refused) => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: (text: string) => {
          if (refused) return Promise.reject(new Error("The clipboard is not this page's to write"));
          window.wireworkCopied = text;
          return Promise.resolve();
        },
      },
    });
  }, refuses);

When("I copy the document {string}", async ({ page }, name: string) => {
  await standInForClipboard(page, false);
  await documentNamed(page, name).getByTestId("document-copy").click();
});

/** A browser may refuse the clipboard — no permission, a page that is not secure: the copy does not go through. */
When("I copy the document {string} in a browser that refuses the clipboard", async ({ page }, name: string) => {
  await standInForClipboard(page, true);
  await documentNamed(page, name).getByTestId("document-copy").click();
});

/** Said beside the button, which is "Copy" still — and nothing was copied. */
Then("the document {string} says its text could not be copied", async ({ page }, name: string) => {
  const reader = documentNamed(page, name);
  await expect(reader.getByTestId("document-copy")).toHaveAttribute("data-copied", "failed");
  await expect(reader.getByTestId("document-copy-status")).toHaveText("Could not copy");
  await expect(reader.getByTestId("document-copy")).toHaveText("Copy");
  expect(await page.evaluate(() => window.wireworkCopied)).toBeUndefined();
});

/**
 * The text is DRAWN, not printed: its lists are lists — one inside a line of another among them —, its code stands
 * in blocks of its own, and no mark of the Markdown is left in a heading.
 */
Then("the document {string} draws its lists and its code as such", async ({ page }, name: string) => {
  const text = textOf(page, name);
  await expect(text.locator("ul > li").first()).toBeAttached();
  await expect(text.locator("ol > li").first()).toBeAttached();
  await expect(text.locator("li > ul > li").first()).toBeAttached();
  await expect(text.locator("pre > code").first()).toBeAttached();
  await expect(text.getByRole("heading").filter({ hasText: /[`#*]/ })).toHaveCount(0);
});

/** A jump scrolls the text's own box: the page stands where it stood. */
Then("the page itself has not scrolled", async ({ page }) => {
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

/** The widget says so beside its button, and what it copied is its whole text — as long as it says the text is. */
Then("the document {string} says its text was copied", async ({ page }, name: string) => {
  const reader = documentNamed(page, name);
  await expect(reader.getByTestId("document-copy")).toHaveAttribute("data-copied", "yes");
  await expect(reader.getByTestId("document-copy-status")).toHaveText("Copied");
  // The button is "Copy" still: what it does, not how the last press went.
  await expect(reader.getByTestId("document-copy")).toHaveText("Copy");
  const copied = await page.evaluate(() => window.wireworkCopied?.length ?? -1);
  expect(copied).toBe(Number(await reader.getAttribute("data-characters")));
});
