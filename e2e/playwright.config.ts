import { defineConfig, devices } from "@playwright/test";
import { cucumberReporter, defineBddConfig } from "playwright-bdd";

const testDir = defineBddConfig({
  features: "features/**/*.feature",
  steps: "steps/**/*.ts",
});

const ci = Boolean(process.env["CI"]);

/** What the `edge-scrollbars` project turns off: Playwright's own list, and scrollbars drawn over the content. */
const SCROLLBARS_OFF = [
  "AcceptCHFrame",
  "AvoidUnnecessaryBeforeUnloadCheckSync",
  "DestroyProfileOnBrowserClose",
  "DialMediaRouteProvider",
  "GlobalMediaControls",
  "HttpsUpgrades",
  "LensOverlay",
  "MediaRouter",
  "PaintHolding",
  "ThirdPartyStoragePartitioning",
  "Translate",
  "AutoDeElevate",
  "OverlayScrollbar",
].join(",");

/**
 * The suite's window: 1520 pixels wide, so that beside the playground's MENU — 240 pixels wide until a scenario
 * drags it — a page has the 1280 the scenarios were measured in. A scenario that narrows the window counts the
 * menu in (`the browser window is <n> pixels wide`).
 */
const WINDOW = { width: 1520, height: 720 };

export default defineConfig({
  testDir,
  // CI: a stray `.only` fails the run, and one retry separates a flake
  // (passes on retry, still reported) from a real failure.
  forbidOnly: ci,
  retries: ci ? 1 : 0,
  reporter: [
    [ci ? "line" : "list"],
    // Reports a person can open — the scenario text with pass/fail per
    // step (cucumber) and traces on failure (playwright). Never auto-opened.
    cucumberReporter("html", { outputFile: "reports/cucumber/index.html" }),
    ["html", { outputFolder: "reports/playwright", open: "never" }],
  ],
  use: {
    // Own port: never collides with (or kills) a developer's `pnpm dev` on 5173.
    baseURL: "http://localhost:5174",
    trace: "retain-on-failure",
    // Reading the clipboard back (the Copy cell) needs the browser's leave — for every scenario, up front.
    permissions: ["clipboard-read", "clipboard-write"],
  },
  // Microsoft Edge is the one approved browser: the installed one, through Playwright's `msedge` channel (nothing is downloaded).
  projects: [
    {
      name: "edge",
      grepInvert: /@scrollbars/,
      use: { ...devices["Desktop Edge"], channel: "msedge", viewport: WINDOW },
    },
    // The same Edge with scrollbars that TAKE ROOM, as on Windows — for the scenarios tagged @scrollbars alone. A
    // headless browser hides its scrollbars and macOS draws them over the content: neither is what a box that
    // must leave room for its scrollbar can be shown in.
    {
      name: "edge-scrollbars",
      grep: /@scrollbars/,
      use: {
        ...devices["Desktop Edge"],
        channel: "msedge",
        viewport: WINDOW,
        // A browser keeps ONE value of `--disable-features`, the last: ours repeats the features Playwright 1.55
        // turns off itself (chromiumSwitches.js) and adds the overlay scrollbar — or every one of Playwright's
        // would be back on. Check the list when Playwright is upgraded.
        launchOptions: { ignoreDefaultArgs: ["--hide-scrollbars"], args: [`--disable-features=${SCROLLBARS_OFF}`] },
      },
    },
  ],
  webServer: {
    // A direct node process: Playwright can kill it reliably. A package-
    // manager wrapper leaves an orphaned vite behind, which then serves
    // STALE modules to the next run's first scenarios.
    command: "node node_modules/vite/bin/vite.js --port 5174 --strictPort",
    cwd: "../apps/playground",
    url: "http://localhost:5174",
    // Never reuse a server we did not start: a leftover one serves cached
    // (stale) modules, and the run would silently test old code.
    reuseExistingServer: false,
    gracefulShutdown: { signal: "SIGTERM", timeout: 5_000 },
    timeout: 60_000,
  },
});
