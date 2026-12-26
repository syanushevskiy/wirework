import { describe, expect, it } from "vitest";
import { MENU_SUBMENU_DEPTH, menuAncestorsOf, menuItemSchema, menuLeaves, menuParentOf, type MenuItem } from "../menu";

const items: MenuItem[] = [
  { key: "home", label: "Home", href: "/" },
  {
    key: "reports",
    label: "Reports",
    children: [
      { key: "daily", label: "Daily", href: "/reports/daily" },
      { key: "weekly", label: "Weekly" },
    ],
  },
  { key: "about", label: "About" },
];

describe("menuItemSchema — an item's address", () => {
  const withHref = (href: string) => menuItemSchema.safeParse({ key: "a", label: "A", href }).success;

  it("takes an address of the application", () => {
    expect(withHref("/demo/runs/123456")).toBe(true);
    expect(withHref("/")).toBe(true);
  });

  it("refuses another origin, a script, and a path that is none", () => {
    for (const href of [
      "https://elsewhere.example",
      "//elsewhere.example",
      "/\\elsewhere.example",
      "javascript:alert(1)",
      "runs",
    ]) {
      expect(withHref(href)).toBe(false);
    }
  });

  // regression: a browser drops a tab or a line break from a link — "/<tab>/x" is "//x", another site.
  it("refuses a blank anywhere in the address", () => {
    for (const href of ["/\t/elsewhere.example", "/\n/elsewhere.example", "/a b", "/a\r"]) {
      expect(withHref(href)).toBe(false);
    }
  });
});

describe("menuItemSchema — a submenu", () => {
  /** A chain of `depth` submenus, one inside the other, over one item that is picked. */
  const chainOf = (depth: number): unknown =>
    depth === 0 ? { key: "leaf", label: "Leaf" } : { key: `s${depth}`, label: "S", children: [chainOf(depth - 1)] };

  it("holds items of its own, and submenus among them", () => {
    expect(menuItemSchema.safeParse(items[1]).success).toBe(true);
    const nested = { key: "a", label: "A", children: [{ key: "b", label: "B", children: [{ key: "c", label: "C" }] }] };
    expect(menuItemSchema.safeParse(nested).success).toBe(true);
  });

  it("nests so deep and no deeper — the items may be a server's answer", () => {
    expect(menuItemSchema.safeParse(chainOf(MENU_SUBMENU_DEPTH)).success).toBe(true);
    const tooDeep = menuItemSchema.safeParse(chainOf(MENU_SUBMENU_DEPTH + 1));
    expect(tooDeep.success).toBe(false);
    expect(tooDeep.error?.issues[0]?.message).toBe(`Submenus nest at most ${MENU_SUBMENU_DEPTH} deep`);
  });

  it("leads nowhere itself, and is never empty — at any depth", () => {
    const child = { key: "b", label: "B" };
    expect(menuItemSchema.safeParse({ key: "a", label: "A", href: "/a", children: [child] }).success).toBe(false);
    expect(menuItemSchema.safeParse({ key: "a", label: "A", children: [] }).success).toBe(false);
    const inside = (submenu: unknown) => ({ key: "a", label: "A", children: [submenu] });
    expect(menuItemSchema.safeParse(inside({ key: "b", label: "B", href: "/b", children: [child] })).success).toBe(
      false,
    );
    expect(menuItemSchema.safeParse(inside({ key: "b", label: "B", children: [] })).success).toBe(false);
    // A caption is the menu's own items': a submenu's items stand under no group.
    expect(menuItemSchema.safeParse(inside({ key: "b", label: "B", group: "G" })).success).toBe(false);
  });
});

describe("menuItemSchema — an item shown and not used", () => {
  it("may be disabled: an item, an item of a submenu, a submenu", () => {
    const child = { key: "b", label: "B", disabled: true };
    expect(menuItemSchema.safeParse({ key: "a", label: "A", href: "/a", disabled: true }).success).toBe(true);
    expect(menuItemSchema.safeParse({ key: "a", label: "A", disabled: true, children: [child] }).success).toBe(true);
    expect(menuItemSchema.safeParse({ key: "a", label: "A", disabled: "yes" }).success).toBe(false);
  });

  it("knows nothing of roles: who gets an item is the host's to say", () => {
    expect(menuItemSchema.safeParse({ key: "a", label: "A", roles: ["admin"] }).success).toBe(false);
  });
});

describe("menuLeaves / menuParentOf / menuAncestorsOf", () => {
  const deep: MenuItem[] = [
    { key: "home", label: "Home" },
    {
      key: "reports",
      label: "Reports",
      children: [
        { key: "daily", label: "Daily" },
        { key: "archive", label: "Archive", children: [{ key: "y2025", label: "2025" }] },
      ],
    },
  ];

  it("lists every item that can be picked, the submenus' own in their place", () => {
    expect(menuLeaves(items).map((item) => item.key)).toEqual(["home", "daily", "weekly", "about"]);
    expect(menuLeaves(deep).map((item) => item.key)).toEqual(["home", "daily", "y2025"]);
  });

  it("names every submenu that leads to an item, outermost first", () => {
    expect(menuAncestorsOf(deep, "y2025")).toEqual(["reports", "archive"]);
    expect(menuAncestorsOf(deep, "daily")).toEqual(["reports"]);
    expect(menuAncestorsOf(deep, "home")).toEqual([]);
    // A submenu is not an item that is picked: nothing leads to it as the current one.
    expect(menuAncestorsOf(deep, "archive")).toEqual([]);
    expect(menuAncestorsOf(deep, "nowhere")).toEqual([]);
    expect(menuParentOf(deep, "y2025")).toBe("archive");
  });

  it("names the submenu that holds an item, and none for an item of the menu's own", () => {
    expect(menuParentOf(items, "weekly")).toBe("reports");
    expect(menuParentOf(items, "home")).toBeUndefined();
    expect(menuParentOf(items, "reports")).toBeUndefined();
    expect(menuParentOf(items, "nowhere")).toBeUndefined();
  });
});
