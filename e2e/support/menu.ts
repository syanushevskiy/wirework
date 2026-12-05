/**
 * A MENU — the standard `menu` widget — as the suite finds it: the navigation, its items by key, and the line at
 * its edge. The playground mounts one beside its pages (`apps/playground/src/App.tsx`, `data-testid="nav"`); a
 * page may hold one of its own, as any widget.
 */
import type { Locator, Page } from "@playwright/test";
import { live } from "./page";

/** How wide a collapsed menu is: the rail of icons (`MENU_RAIL_WIDTH` in the contracts package). */
export const RAIL_WIDTH = 56;

/**
 * The items of a menu that POPPED UP — a table's cell menu, a column's actions —, found by role as a person names
 * them: every `menuitem` of the page that is not one of the application's own menu, which is always there.
 */
export const popupMenuItems = (page: Page, name?: string): Locator =>
  page
    .getByRole("menuitem", name === undefined ? {} : { name, exact: true })
    .and(page.locator(':not([data-testid="nav"] *)'));

/** Which menu a step is about: the application's, beside the pages, or the one a page holds. */
export type WhichMenu = "menu" | "page's menu";

export const menuOf = (page: Page, which: WhichMenu = "menu"): Locator =>
  (which === "menu" ? page.getByTestId("nav") : live(page)).getByTestId("antd-menu");

/** What an item says of itself: its key, whether it is the current one. Collapsed, it is there but not to be seen. */
export const menuItemLabel = (page: Page, key: string, which: WhichMenu = "menu"): Locator =>
  menuOf(page, which).locator(`[data-testid="menu-item"][data-key="${key}"]`);

/** The item as it is pressed: the whole line of the menu — an icon alone while the menu is collapsed. */
export const menuItem = (page: Page, key: string, which: WhichMenu = "menu"): Locator =>
  menuOf(page, which)
    .getByRole("menuitem")
    .filter({ has: page.locator(`[data-testid="menu-item"][data-key="${key}"]`) });

export const menuResizer = (page: Page, which: WhichMenu = "menu"): Locator =>
  menuOf(page, which).getByTestId("menu-resizer");

/** Where the pointer takes the line: its middle across, a little under its top — away from the badge in its middle. */
export async function resizerPoint(page: Page, which: WhichMenu = "menu"): Promise<{ x: number; y: number }> {
  const box = await menuResizer(page, which).boundingBox();
  if (box === null) throw new Error("The menu's edge is not on the page");
  return { x: box.x + box.width / 2, y: box.y + Math.min(120, box.height / 4) };
}
