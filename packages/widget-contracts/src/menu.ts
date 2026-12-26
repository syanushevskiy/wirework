/**
 * `menu` contract — an application's SIDE MENU: a column of items at the
 * edge of the page, as wide as the user made it (doc/ADR/0025-menu.md).
 *
 * - The items are a NAMED LIST setting (`items`: a `key`, a `label`, an
 *   optional `icon` by the name the host registered it under, an optional
 *   `href` — an address of the application — and an optional `group`, the
 *   caption its neighbours of the same group stand under). The optional
 *   `items` PORT (a store path holding the same list — a session describes
 *   the menu) wins over the setting.
 * - An item with `children` is a SUBMENU: a press opens and closes it and
 *   emits nothing; its items are picked like any other. A submenu may hold
 *   SUBMENUS of its own, `MENU_SUBMENU_DEPTH` deep at most. Every submenu
 *   that leads to the current item is open; collapsed, a submenu shows its
 *   items beside the rail, and a submenu among them its own beside those
 *   (`data-testid="menu-submenu"` with `data-key`).
 * - WHO SEES WHAT IS THE HOST'S TO SAY, never the menu's: a host — its
 *   server, by the user's roles — writes the items a user gets to the store
 *   (the `items` port) and leaves out what the user may not see. An item it
 *   wants seen and not used says `disabled`: it is greyed out, no link, and
 *   a press on it emits nothing (`aria-disabled`, `data-disabled`). Hiding
 *   or disabling an item protects nothing: the page it led to must refuse
 *   the user itself.
 * - The current item's key lives at the optional `selected` port. An item
 *   the user picks EMITS `selected` with its key and its address — written
 *   back by default; the page's reaction is what goes there (`nav/go`). An
 *   item with an address is a LINK: a click with a modifier, or the middle
 *   button, is the browser's and emits nothing.
 * - THE WIDTH IS THE USER'S. The edge of the menu is a line that is dragged:
 *   between `minWidth` and `maxWidth` the menu is that wide; it is never
 *   wider than `maxWidth`; dragged narrower than `minWidth` it COLLAPSES to
 *   a rail of its items' icons, and dragged back out it opens again. A
 *   double click on the line collapses the menu, and opens a collapsed one
 *   at the width it had. The width and whether it is collapsed are KEPT in
 *   the browser's local storage under `wirework:menu:<stateKey>` (the
 *   `label` by default), so a reload shows the menu as it was left.
 * - A BUTTON AT ITS TOP (the `toggleButton` setting, on by default) does
 *   what the double click does — collapses the menu, and opens a collapsed
 *   one at the width it had — for whoever does not know the line can be
 *   dragged. Open, it is always in view, at the top's right. Collapsed, the
 *   rail shows its icons alone: the button comes into view while the pointer
 *   is over the menu or the keyboard's focus on the button, so it is there
 *   to be pressed again and never in the way.
 *
 * Implementations render a navigation named by `label` (`data-state`
 * `open` / `collapsed`, `data-width` the open width in pixels), every item
 * as `data-testid="menu-item"` with `data-key` and `aria-current="page"` on
 * the current one, and the line as a `separator` (`data-testid="menu-resizer"`)
 * that holds the keyboard's focus — the arrows move it, Enter is the double
 * click — and says which ways it can go as `data-moves`: `both`, `narrower`
 * (the menu is as wide as it may be) or `wider` (it is collapsed).
 */
import { z } from "zod";
import { defineContract, KEBAB_NAME, PATH_SEGMENT } from "@wirework/schema";
import { appPathSchema } from "./table-cell";

/**
 * An item's address. The items may come from a server (the `items` port) and the item is a real link — a click with
 * a modifier is the browser's —, so the address is an application path WITHOUT a blank in it: a browser drops a tab
 * or a line break from a link, and "/<tab>/elsewhere.example" would then lead to another site (ADR-0019).
 */
export const menuHrefSchema = appPathSchema.regex(/^\S+$/, "An address has no blank in it");

/** An item that is picked: what a submenu holds, and what the menu's own items are made of. */
export const menuLeafSchema = z
  .object({
    key: z.string().regex(PATH_SEGMENT, "A key is one path segment"),
    label: z.string().min(1),
    /** The icon's name as the host registered it; without one the collapsed menu shows the label's first letter. */
    icon: z.string().regex(KEBAB_NAME, "An icon name is kebab-case").optional(),
    /** Where the item leads: an address of the application. */
    href: menuHrefSchema.optional(),
    /** Shown, and not to be picked: greyed out, no link. On a submenu: it does not open. */
    disabled: z.boolean().optional(),
  })
  .strict();
export type MenuLeaf = z.infer<typeof menuLeafSchema>;

/**
 * How deep submenus nest: a chain of at most this many, the menu's own counted. The items may be a server's answer
 * (the `items` port), and what is read as data has a limit (ADR-0019) — a menu nested deeper is not a menu a person
 * finds anything in either.
 */
export const MENU_SUBMENU_DEPTH = 4;

/** An item of the menu at any depth: one that is picked, or — with `children` — a SUBMENU, which may hold submenus. */
export interface MenuNode extends MenuLeaf {
  /** The items the submenu opens over. The item itself is then not picked — a press opens and closes it. */
  children?: MenuNode[] | undefined;
}

const leadsNowhere = {
  message: "A submenu leads nowhere itself: give the address to one of its items",
  path: ["href"],
};
const noAddressOfItsOwn = (item: { href?: unknown; children?: unknown }) =>
  item.children === undefined || item.href === undefined;

/** An item under which `levels` more submenus may still open; with none left, it can only be picked. */
function nodeSchema(levels: number): z.ZodType<MenuNode> {
  const children =
    levels === 0
      ? z.never({ invalid_type_error: `Submenus nest at most ${MENU_SUBMENU_DEPTH} deep` }).optional()
      : z
          .array(nodeSchema(levels - 1))
          .min(1)
          .optional();
  return menuLeafSchema.extend({ children }).strict().refine(noAddressOfItsOwn, leadsNowhere);
}

export const menuItemSchema = menuLeafSchema
  .extend({
    /** The caption the item stands under, with its neighbours that name the same one. */
    group: z.string().min(1).optional(),
    /** A SUBMENU: the items it opens over — submenus among them. The item itself is then not picked. */
    children: z
      .array(nodeSchema(MENU_SUBMENU_DEPTH - 1))
      .min(1)
      .optional(),
  })
  .strict()
  .refine(noAddressOfItsOwn, leadsNowhere);
export type MenuItem = z.infer<typeof menuItemSchema>;

/** Every item that can be picked, the submenus' own among them at any depth, in the order they are shown. */
export const menuLeaves = (items: readonly MenuNode[]): MenuLeaf[] =>
  items.flatMap((item) => (item.children === undefined ? [item] : menuLeaves(item.children)));

/** The submenus that lead to the item, outermost first — undefined when the items do not hold it. */
function pathTo(items: readonly MenuNode[], key: string): string[] | undefined {
  for (const item of items) {
    if (item.children === undefined) {
      if (item.key === key) return [];
      continue;
    }
    const below = pathTo(item.children, key);
    if (below !== undefined) return [item.key, ...below];
  }
  return undefined;
}

/**
 * The keys of the submenus that lead to the item, from the menu's own down to the one that holds it; none for an
 * item of the menu's own, and none for a key no item has.
 */
export const menuAncestorsOf = (items: readonly MenuNode[], key: string): string[] => pathTo(items, key) ?? [];

/** The key of the submenu that holds the item, if one does. */
export const menuParentOf = (items: readonly MenuNode[], key: string): string | undefined => {
  const above = menuAncestorsOf(items, key);
  return above[above.length - 1];
};

/** How wide a collapsed menu is, in pixels: the rail of icons. */
export const MENU_RAIL_WIDTH = 56;

export const menuContract = defineContract({
  kind: "menu",
  description: "A side menu whose edge is dragged: as wide as the user made it, a rail of icons when collapsed",
  io: {
    inputs: {
      selected: {
        description: "Store path holding the current item's key (optional; without it no item is current)",
        value: z.string(),
        required: false,
      },
      items: {
        description:
          "Store path holding the items (optional; wins over the items setting — a session describes the menu)",
        value: z.array(menuItemSchema),
        required: false,
      },
    },
  },
  events: {
    selected: {
      description: "Fired when the user picks an item, with its key and its address — call nav/go with the address",
      payload: z.object({ key: z.string(), href: z.string().optional() }),
      primary: "key",
      writesBack: "selected",
    },
  },
  settings: z.object({
    label: z.string().min(1).default("Menu").describe("The accessible name of the navigation"),
    items: z
      .array(menuItemSchema)
      .default([
        { key: "first", label: "First" },
        { key: "second", label: "Second" },
      ])
      .describe("The items, in order"),
    width: z
      .number()
      .int()
      .min(MENU_RAIL_WIDTH)
      .default(240)
      .describe("How wide the menu is until the user drags its edge, in pixels"),
    minWidth: z
      .number()
      .int()
      .min(MENU_RAIL_WIDTH)
      .default(160)
      .describe("The least width of an open menu, in pixels: dragged narrower, it collapses to its icons"),
    maxWidth: z
      .number()
      .int()
      .min(MENU_RAIL_WIDTH)
      .default(400)
      .describe("The most the menu can be dragged to, in pixels"),
    stateKey: z
      .string()
      .min(1)
      .optional()
      .describe("The name the width and the collapsed state are kept under in local storage; the label by default"),
    toggleButton: z
      .boolean()
      .default(true)
      .describe(
        "Offer a button at the top of the menu that collapses it to its icons and opens it again; while the menu is collapsed it shows only under the pointer or the keyboard's focus",
      ),
  }),
  preview: {
    seed: { preview: { page: "runs" } },
    viewModel: {
      inputs: { selected: "preview.page" },
      label: "Pages",
      items: [
        { key: "runs", label: "Runs", icon: "table" },
        { key: "settings", label: "Settings", icon: "settings" },
      ],
      width: 200,
    },
  },
});
