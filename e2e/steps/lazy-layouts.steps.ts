/** A layout engine whose library is loaded by the pages that use it (doc/ADR/0018-lazy-widgets.md, "Layout engines"). */
import { expect, type Locator, type Page } from "@playwright/test";
import { createBdd } from "playwright-bdd";
import type { Console } from "../support/console";
import { live } from "../support/page";

const { Given, When, Then } = createBdd();

/** The module that holds an engine's renderer, and with it the library. */
const RENDERERS: Record<string, RegExp> = { flexlayout: /FlexLayoutView/, gridstack: /GridstackView/ };

function rendererOf(engine: string): RegExp {
  const code = RENDERERS[engine];
  if (code === undefined) throw new Error(`"${engine}" is not late (late: ${Object.keys(RENDERERS).join(", ")})`);
  return code;
}

/* ------------------------------ on its way ------------------------------ */

const onItsWay = new WeakMap<Page, () => void>();

/** That one file is held back, not the servers' answers: who is signed in is known, so an edit can begin. Before opening the page. */
Given("the library of the {string} engine is long on its way", async ({ page }, engine: string) => {
  const arrived = new Promise<void>((resolve) => onItsWay.set(page, resolve));
  await page.route(rendererOf(engine), async (route) => {
    await arrived;
    await route.continue();
  });
});

When("the library of the {string} engine arrives", async ({ page }, engine: string) => {
  rendererOf(engine);
  onItsWay.get(page)?.();
});

const loadedLibraries = (page: Page, engine: string): Promise<number> =>
  page.evaluate((name) => ((window as Console).wirework?.loaded() ?? []).filter((one) => one === name).length, engine);

Then("the library of the {string} engine was not loaded", async ({ page }, engine: string) => {
  rendererOf(engine);
  expect(await loadedLibraries(page, engine)).toBe(0);
});

Then("the library of the {string} engine was loaded once", async ({ page }, engine: string) => {
  await expect.poll(() => loadedLibraries(page, engine)).toBe(1);
});

/* ------------------------------ the places ------------------------------ */

/** Boxes from the page's own corner: what stands above the page may still grow. */
async function boxesIn(page: Page, parts: Locator): Promise<number[][]> {
  const corner = await live(page).boundingBox();
  if (corner === null) throw new Error("the page is not on the screen");
  return parts.evaluateAll(
    (elements, { x, y }) =>
      elements.map((element) => {
        const box = element.getBoundingClientRect();
        return [box.x - x, box.y - y, box.width, box.height].map(Math.round);
      }),
    corner,
  );
}

const places = new WeakMap<Page, { boxes: number[][]; height: number | undefined }>();
const heightOf = async (page: Page) => (await live(page).boundingBox())?.height;

Then("the page waits for its layout, with {int} place(s)", async ({ page }, count: number) => {
  await expect(live(page)).toHaveAttribute("data-loading", "true");
  const shown = live(page).getByTestId("layout-loading").getByTestId("layout-place");
  await expect(shown).toHaveCount(count);
  // Seen, not only there; and after a moment only, for nobody is to see them flash where the library is quick.
  await expect(shown.first()).toHaveCSS("animation-delay", "0.2s");
  await expect.poll(() => shown.first().evaluate((element) => getComputedStyle(element).opacity)).toBe("1");
  places.set(page, { boxes: await boxesIn(page, shown), height: await heightOf(page) });
});

/** What the libraries draw a widget's place as: a pane of FlexLayout, a cell of a grid. The page's own, not those in its cards. */
const drawn = (page: Page) =>
  live(page)
    .locator('.flexlayout__tabset, [data-testid="grid-item"]')
    .and(page.locator('xpath=//*[not(ancestor::*[@data-testid="layout"])]'));

Then("the page is laid out", async ({ page }) => {
  await expect(live(page)).not.toHaveAttribute("data-loading");
  await expect(live(page).getByTestId("layout-loading")).toHaveCount(0);
  await expect(live(page).getByTestId("layout-error")).toHaveCount(0);
  await expect(live(page).getByTestId("cell").first()).toBeVisible();
});

/** FlexLayout's line between two panes, which the places leave free around each of them. */
const LINE_PX = 8;

/** Each one within the width of that line, and the page as high as it was: nothing jumps. */
Then("what is laid out stands where its places were", async ({ page }) => {
  const before = places.get(page);
  if (before === undefined) throw new Error('say "the page waits for its layout, with <n> places" first');
  const apart = async (): Promise<number> => {
    const now = await boxesIn(page, drawn(page));
    if (now.length !== before.boxes.length) return Infinity;
    return Math.max(
      ...now.flatMap((box, at) => box.map((length, side) => Math.abs(length - (before.boxes[at]?.[side] ?? NaN)))),
    );
  };
  await expect.poll(apart).toBeLessThanOrEqual(LINE_PX);
  expect(await heightOf(page)).toBe(before.height);
});

/* --------------------------- it did not arrive --------------------------- */

Then(
  "the page says {string} and to reload the page if loading it again does not help",
  async ({ page }, sentence: string) => {
    const problem = live(page).getByTestId("layout-error");
    await expect(problem).toHaveAttribute("data-problem", "load-failed");
    await expect(problem).toContainText(sentence);
    await expect(problem).toContainText("If that does not help, reload the page.");
    await expect(live(page).getByTestId("cell")).toHaveCount(0);
  },
);

When("I load the layout again", async ({ page }) => {
  await live(page).getByTestId("layout-error").getByRole("button", { name: "Load again" }).click();
});
