import type { Page } from "@playwright/test";

/**
 * What this page was asked to copy, kept IN THE PAGE: the machine's clipboard is shared by every worker of a run —
 * another scenario reads it —, so the scenario's copy never reaches it. The page's `writeText` is stood in for
 * before the press; whoever copies is told the copy went well, as the browser would tell it.
 */
declare global {
  interface Window {
    wireworkCopied?: string;
  }
}

export const standInForClipboard = (page: Page, refuses: boolean) =>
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

/** What the page was asked to copy, if it was. */
export const copiedText = (page: Page): Promise<string | undefined> => page.evaluate(() => window.wireworkCopied);
