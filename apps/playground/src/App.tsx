/**
 * Playground shell — ONLY presentation (guidelines: render-only
 * components): the MENU at the left and the title, which stay while the
 * router swaps the page beside them (`Outlet`). The menu is the standard
 * `menu` widget, mounted by the host itself (hooks/use-shell-menu.ts): its
 * edge is dragged, and how wide it is stays the user's across reloads.
 * Styling: Ant Design components plus the app's own semantic classes
 * (index.css); engine and widget packages stay on semantic CSS.
 */
import { Typography } from "antd";
import { Outlet } from "react-router";
import { WidgetMount } from "@wirework/react";
import { useShellMenu } from "./hooks/use-shell-menu";

export function App() {
  const menu = useShellMenu();
  return (
    <div className="pg-shell">
      {/* As tall as the window and in view however far the page is scrolled. */}
      <aside className="pg-menu" data-testid="nav">
        <WidgetMount {...menu} />
      </aside>
      <main className="pg-main">
        <header className="pg-header">
          <Typography.Title level={2} className="pg-title">
            Wirework Playground
          </Typography.Title>
        </header>
        <Outlet />
      </main>
    </div>
  );
}
