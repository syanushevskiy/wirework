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
 * - An item with `children` is a SUBMENU, one level deep: a press opens and
 *   closes it and emits nothing; its items are picked like any other. The
 *   submenu that holds the current item is open; collapsed, a submenu shows
 *   its items beside the rail (`data-testid="menu-submenu"` with `data-key`).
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

export const menuItemSchema = menuLeafSchema
  .extend({
    /** The caption the item stands under, with its neighbours that name the same one. */
    group: z.string().min(1).optional(),
    /** A SUBMENU: the items it opens over. The item itself is then not picked — a press opens and closes it. */
    children: z.array(menuLeafSchema).min(1).optional(),
  })
  .strict()
  .refine((item) => item.children === undefined || item.href === undefined, {
    message: "A submenu leads nowhere itself: give the address to one of its items",
    path: ["href"],
  });
export type MenuItem = z.infer<typeof menuItemSchema>;

/** Every item that can be picked, the submenus' own among them, in the order they are shown. */
export const menuLeaves = (items: readonly MenuItem[]): MenuLeaf[] => items.flatMap((item) => item.children ?? [item]);

/** The key of the submenu that holds the item, if one does. */
export const menuParentOf = (items: readonly MenuItem[], key: string): string | undefined =>
  items.find((item) => item.children?.some((child) => child.key === key) === true)?.key;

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
