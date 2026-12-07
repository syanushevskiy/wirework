/**
 * WHAT THE PLAYGROUND'S MENU HOLDS, AND FOR WHOM — pure, no React
 * (doc/ADR/0025-menu.md, "Who sees what").
 *
 * The menu widget knows nothing of roles: it shows the items it is given.
 * This HOST decides them — here from a list of its own, by the roles the
 * session answered with; a real application's server would send the list.
 * An entry may NEED a role: a user without it either does not get the item
 * at all (`hidden`) or gets it shown and not to be used (`disabled`).
 *
 * This is PRESENTATION ONLY (doc/ADR/0012-roles.md): an item left out
 * protects nothing — the address still opens for whoever types it, and what
 * the page shows there is the server's to refuse.
 */
import { menuLeaves, type MenuItem, type MenuLeaf } from "@wirework/widget-contracts";
import { PAGE_ROUTES, type PageRoute } from "./host/routes";

/** What an entry asks of the user: a role, and what a user without it gets instead of the item. */
interface Needs {
  role: string;
  otherwise: "hidden" | "disabled";
}

type LeafEntry = MenuLeaf & { needs?: Needs };
type Entry = Omit<MenuItem, "children"> & { needs?: Needs; children?: LeafEntry[] };

/** The icon of each page of the menu, by the names the menu widget knows. */
const ICONS: Partial<Record<PageRoute["page"], string>> = {
  pagination: "table",
  "infinite-list": "list",
  "ag-grid": "grid",
  settings: "settings",
  flexlayout: "layout",
  roles: "team",
  editor: "code",
  builder: "build",
};

const menu = PAGE_ROUTES.filter((route) => route.menu);

const pageEntry = ({ page, path, title }: PageRoute): Entry => ({
  key: page,
  label: title,
  href: path,
  group: page === "builder" ? "Tools" : "Demo app",
  ...(ICONS[page] === undefined ? {} : { icon: ICONS[page] }),
});

/**
 * A SUBMENU of the demo: runs' own pages, which no other entry of the menu leads to (a run's page is reached from a
 * table's link). Two are everybody's; one only an admin gets; one everybody sees and only a Wirework admin may use.
 */
const RUNS_SUBMENU: Entry = {
  key: "run-pages",
  label: "Run pages",
  icon: "dashboard",
  group: "Demo app",
  children: [
    { key: "run-123456", label: "Run 123456", href: "/demo/runs/123456" },
    { key: "run-123457", label: "Run 123457", href: "/demo/runs/123457" },
    {
      key: "run-123458",
      label: "Run 123458 (admins)",
      href: "/demo/runs/123458",
      needs: { role: "admin", otherwise: "hidden" },
    },
    {
      key: "run-123459",
      label: "Run 123459 (Wirework admins)",
      href: "/demo/runs/123459",
      needs: { role: "wirework-admin", otherwise: "disabled" },
    },
  ],
};

/** Everything the menu could hold: the demo's pages and the submenu under one caption, the host's tools under another. */
const ENTRIES: Entry[] = [
  ...menu.filter((route) => route.page !== "builder").map(pageEntry),
  RUNS_SUBMENU,
  ...menu.filter((route) => route.page === "builder").map(pageEntry),
];

/** One entry for a user with these roles: the item, the item disabled, or nothing. */
function granted<T extends { needs?: Needs }>(entry: T, roles: readonly string[]): Omit<T, "needs">[] {
  const { needs, ...item } = entry;
  if (needs === undefined || roles.includes(needs.role)) return [item];
  return needs.otherwise === "hidden" ? [] : [{ ...item, disabled: true }];
}

/** The menu of a user with these roles. A submenu left with no items is not shown either. */
export const menuFor = (roles: readonly string[]): MenuItem[] =>
  ENTRIES.flatMap((entry) => granted(entry, roles)).flatMap(({ children, ...item }) => {
    if (children === undefined) return [item];
    const own = children.flatMap((child) => granted(child, roles));
    return own.length === 0 ? [] : [{ ...item, children: own }];
  });

/**
 * The key of the item of THIS USER'S menu the address is the address of; "" for an address their menu does not
 * list — another run's page, or a page whose item they do not get (an address still opens; no item is current).
 */
export const entryAt = (pathname: string, items: readonly MenuItem[]): string =>
  menuLeaves(items).find((item) => item.href === pathname)?.key ?? "";
