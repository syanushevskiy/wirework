import { describe, expect, it } from "vitest";
import { menuItemSchema, menuLeaves, menuParentOf, type MenuItem } from "../menu";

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
  it("holds items of its own, one level deep", () => {
    expect(menuItemSchema.safeParse(items[1]).success).toBe(true);
    const nested = { key: "a", label: "A", children: [{ key: "b", label: "B", children: [{ key: "c", label: "C" }] }] };
    expect(menuItemSchema.safeParse(nested).success).toBe(false);
  });

  it("leads nowhere itself, and is never empty", () => {
    const child = { key: "b", label: "B" };
    expect(menuItemSchema.safeParse({ key: "a", label: "A", href: "/a", children: [child] }).success).toBe(false);
    expect(menuItemSchema.safeParse({ key: "a", label: "A", children: [] }).success).toBe(false);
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

describe("menuLeaves / menuParentOf", () => {
  it("lists every item that can be picked, the submenus' own in their place", () => {
    expect(menuLeaves(items).map((item) => item.key)).toEqual(["home", "daily", "weekly", "about"]);
  });

  it("names the submenu that holds an item, and none for an item of the menu's own", () => {
    expect(menuParentOf(items, "weekly")).toBe("reports");
    expect(menuParentOf(items, "home")).toBeUndefined();
    expect(menuParentOf(items, "reports")).toBeUndefined();
    expect(menuParentOf(items, "nowhere")).toBeUndefined();
  });
});
