/**
 * The toolbar: "add a role" (what name is a role name, and what is refused with a reason), and WHO THE PAGE IS
 * CUSTOMIZED FOR — one choice in place of the overlay switch and the role (doc/ADR/0026-customization-ux.md).
 */
import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { audienceOf, roleNameProblem } from "../index";
import { usePageToolbar, type PageToolbarInput } from "../use-page-toolbar";
import type { EditTarget } from "../page-edits";

describe("roleNameProblem", () => {
  const known = ["app-user", "admin"];

  it("accepts a kebab-case name the application does not grant yet", () => {
    expect(roleNameProblem("reviewer", known)).toBeUndefined();
    expect(roleNameProblem("ops/on-call", known)).toBeUndefined();
  });

  it("refuses an empty name, a name that is not kebab-case, and a role already there — each with its reason", () => {
    expect(roleNameProblem("", known)).toBe("type a role name");
    expect(roleNameProblem("App User", known)).toMatch(/kebab-case/);
    expect(roleNameProblem("Admin", known)).toMatch(/kebab-case/);
    expect(roleNameProblem("admin", known)).toBe('the role "admin" is already there');
  });
});

describe("audienceOf", () => {
  it("names the edit target as the person chooses it", () => {
    expect(audienceOf("user")).toBe("me");
    expect(audienceOf("base")).toBe("everyone");
    expect(audienceOf({ role: "admin" })).toBe("role:admin");
  });
});

describe("usePageToolbar — the audience", () => {
  const toolbar = (target: EditTarget, more: Partial<PageToolbarInput> = {}) => {
    const onToggleOverlay = vi.fn();
    const onSelectRole = vi.fn();
    const { result } = renderHook(() =>
      usePageToolbar({
        page: "demo",
        engines: [],
        engine: "list",
        engineLock: "configured",
        onSelectEngine: vi.fn(),
        editing: false,
        pendingChanges: 0,
        editLock: undefined,
        onEdit: vi.fn(),
        onSave: vi.fn(),
        onCancel: vi.fn(),
        overlay: target === "user",
        overlayLock: undefined,
        onToggleOverlay,
        target,
        knownRoles: ["qa", "admin"],
        onSelectRole,
        ...more,
      }),
    );
    return { audience: result.current.audience, onToggleOverlay, onSelectRole };
  };

  it("offers me, everyone and every role the host lists, the target chosen", () => {
    const { audience } = toolbar({ role: "admin" });
    expect(audience.value).toBe("role:admin");
    expect(audience.options.map((option) => option.value)).toEqual(["me", "everyone", "role:qa", "role:admin"]);
  });

  it("turns the overlay on for me, off with no role for everyone, and chooses the role for a role", () => {
    const me = toolbar("base");
    me.audience.choose("me");
    expect(me.onToggleOverlay).toHaveBeenCalledWith(true);
    expect(me.onSelectRole).not.toHaveBeenCalled();

    const everyone = toolbar({ role: "admin" });
    everyone.audience.choose("everyone");
    expect(everyone.onSelectRole).toHaveBeenCalledWith(undefined);
    expect(everyone.onToggleOverlay).toHaveBeenCalledWith(false);

    const role = toolbar("user");
    role.audience.choose("role:qa");
    expect(role.onSelectRole).toHaveBeenCalledWith("qa");
    expect(role.onToggleOverlay).not.toHaveBeenCalled();
  });

  it("keeps me out of reach while the overlay is locked, saying why — and a choice of it does nothing", () => {
    const { audience, onToggleOverlay } = toolbar("base", { overlayLock: "no-widgets" });
    expect(audience.options[0]).toEqual({ value: "me", kind: "me", lock: "no-widgets" });
    audience.choose("me");
    expect(onToggleOverlay).not.toHaveBeenCalled();
  });

  it("offers the role edited for even when the host no longer lists it — the list shows what is chosen", () => {
    const { audience } = toolbar({ role: "reviewer" });
    expect(audience.options.map((option) => option.value)).toEqual([
      "me",
      "everyone",
      "role:qa",
      "role:admin",
      "role:reviewer",
    ]);
  });

  it("offers no role when the host takes no role choice", () => {
    const { audience } = toolbar("user", { onSelectRole: undefined });
    expect(audience.options.map((option) => option.value)).toEqual(["me", "everyone"]);
  });
});
