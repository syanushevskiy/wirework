/**
 * Menu — the antd implementation of the `menu` contract: an antd Menu of
 * the contract's items in a navigation as wide as the user made it, with
 * the line at its edge that is dragged, double clicked or moved by the
 * keyboard — and a button at its top that collapses it and opens it again.
 * Collapsed, the antd Menu shows its items' icons alone, each naming itself
 * in a tip. Render-only: logic in useMenu.
 *
 * A factory, like the tables: `createAntdMenu({ icons })` for a host's own
 * icons by name, laid over the standard ones (`STANDARD_MENU_ICONS`).
 */
import type { ComponentType, ReactNode } from "react";
import {
  AppstoreOutlined,
  BuildOutlined,
  CaretLeftFilled,
  CaretRightFilled,
  CodeOutlined,
  DashboardOutlined,
  FileTextOutlined,
  HomeOutlined,
  LayoutOutlined,
  MenuFoldOutlined,
  MenuUnfoldOutlined,
  SettingOutlined,
  StarOutlined,
  TableOutlined,
  TeamOutlined,
  UnorderedListOutlined,
} from "@ant-design/icons";
import { Button, Menu, Tooltip, type MenuProps } from "antd";
import type { ContractProps } from "@wirework/schema";
import { implementContract } from "@wirework/react";
import { menuContract, type MenuItem, type MenuLeaf, type MenuNode } from "@wirework/widget-contracts";
import { useMenu } from "../hooks/use-menu";
import type { MenuMoves } from "../menu-width";

/** Exported so the hook can type its `emit` without a runtime cycle. */
export type MenuEvents = (typeof menuContract)["events"];

/** An icon a menu item names: any component that draws one. */
export type MenuIcons = Readonly<Record<string, ComponentType>>;

/** The icons every menu has; a host's own are laid over them by name. */
export const STANDARD_MENU_ICONS: MenuIcons = {
  home: HomeOutlined,
  table: TableOutlined,
  list: UnorderedListOutlined,
  grid: AppstoreOutlined,
  settings: SettingOutlined,
  layout: LayoutOutlined,
  team: TeamOutlined,
  code: CodeOutlined,
  build: BuildOutlined,
  file: FileTextOutlined,
  star: StarOutlined,
  dashboard: DashboardOutlined,
};

export interface AntdMenuOptions {
  /** The host's own icons by name, over the standard ones. */
  icons?: MenuIcons;
}

type AntdItems = NonNullable<MenuProps["items"]>;
type AntdItem = AntdItems[number];

/** What the toggle button does next, as its name and its tip say it: "Collapse Menu", "Open Menu". */
const toggleLabel = (collapsed: boolean, label: string): string => `${collapsed ? "Open" : "Collapse"} ${label}`;

/** What the line shows under the pointer: which ways it can go. */
function EdgeHint({ moves }: { moves: MenuMoves }) {
  return (
    <span className="ww-menu__hint" data-testid="menu-resizer-hint" aria-hidden>
      {moves === "wider" ? null : <CaretLeftFilled data-arrow="left" />}
      {moves === "both" ? <span className="ww-menu__hint-line" data-arrow="line" /> : null}
      {moves === "narrower" ? null : <CaretRightFilled data-arrow="right" />}
    </span>
  );
}

export function createAntdMenu({ icons: own }: AntdMenuOptions = {}) {
  const icons = own === undefined ? STANDARD_MENU_ICONS : { ...STANDARD_MENU_ICONS, ...own };

  /** An item's icon: the one it names, or — so a collapsed menu never shows a blank — the first letter of its label. */
  function iconOf(item: MenuLeaf): ReactNode {
    const Icon = item.icon === undefined ? undefined : icons[item.icon];
    return Icon === undefined ? (
      <span className="ww-menu__letter" aria-hidden>
        {item.label.slice(0, 1).toUpperCase()}
      </span>
    ) : (
      <Icon />
    );
  }

  /** A submenu as antd's: its title — which opens and closes it — over its items, submenus among them. */
  function submenu(item: MenuNode, children: readonly MenuNode[], selected: string): AntdItem {
    return {
      key: item.key,
      icon: iconOf(item),
      // A disabled submenu does not open.
      disabled: item.disabled === true,
      label: (
        <span data-testid="menu-submenu" data-key={item.key} data-disabled={item.disabled === true}>
          {item.label}
        </span>
      ),
      children: children.map((child) => entry(child, selected)),
    };
  }

  function entry(item: MenuNode, selected: string): AntdItem {
    return item.children === undefined ? leaf(item, selected) : submenu(item, item.children, selected);
  }

  /**
   * The item as antd's: a link where it leads somewhere, saying itself what it is and whether it is the current one.
   * A DISABLED item is shown and not used: antd greys it out and takes no press, and it is no link — a link would
   * still open in another tab.
   */
  function leaf(item: MenuLeaf, selected: string): AntdItem {
    const disabled = item.disabled === true;
    const said = {
      "data-testid": "menu-item",
      "data-key": item.key,
      "data-disabled": disabled,
      ...(item.key === selected ? { "aria-current": "page" as const } : {}),
    };
    return {
      key: item.key,
      icon: iconOf(item),
      disabled,
      // What the collapsed menu's tip says.
      title: item.label,
      label:
        item.href === undefined || disabled ? (
          <span {...said}>{item.label}</span>
        ) : (
          <a href={item.href} {...said}>
            {item.label}
          </a>
        ),
    };
  }

  /** Neighbours that name the same group stand under its caption; the others stand alone. */
  function antdItems(items: readonly MenuItem[], selected: string): AntdItems {
    const out: AntdItems = [];
    let group: { name: string; children: AntdItems } | undefined;
    for (const item of items) {
      if (item.group === undefined) {
        group = undefined;
        out.push(entry(item, selected));
      } else if (group?.name === item.group) {
        group.children.push(entry(item, selected));
      } else {
        group = { name: item.group, children: [entry(item, selected)] };
        out.push({
          type: "group",
          key: `group:${item.group}:${item.key}`,
          label: item.group,
          children: group.children,
        });
      }
    }
    return out;
  }

  function AntdMenu({ viewModel, store, emit }: ContractProps<typeof menuContract>) {
    const view = useMenu(
      store,
      emit,
      { selected: viewModel.inputs.selected, items: viewModel.inputs.items },
      menuContract.io.inputs,
      {
        label: viewModel.label,
        items: viewModel.items,
        width: viewModel.width,
        minWidth: viewModel.minWidth,
        maxWidth: viewModel.maxWidth,
        stateKey: viewModel.stateKey,
      },
    );
    const { state, limits } = view;
    // What the button does next: its name and its tip.
    const toggleName = toggleLabel(state.collapsed, viewModel.label);
    return (
      <nav
        className="ww-menu"
        data-testid="antd-menu"
        aria-label={viewModel.label}
        data-path={viewModel.inputs.selected}
        data-selected={view.selected}
        data-state={state.collapsed ? "collapsed" : "open"}
        // The OPEN width — what a collapsed menu opens at.
        data-width={state.width}
        data-dragging={view.dragging}
        style={{ width: view.width }}
      >
        {/*
          The button that collapses the menu and opens it again: what the edge's double click does, for whoever does
          not know the line. Collapsed, it shows under the pointer or the keyboard's focus (styles.css).
        */}
        {viewModel.toggleButton ? (
          <div className="ww-menu__head">
            <Tooltip title={toggleName} placement="right">
              <Button
                type="text"
                size="small"
                className="ww-menu__toggle"
                icon={state.collapsed ? <MenuUnfoldOutlined /> : <MenuFoldOutlined />}
                onClick={view.toggle}
                aria-label={toggleName}
                aria-expanded={!state.collapsed}
                data-testid="menu-toggle"
              />
            </Tooltip>
          </div>
        ) : null}
        <div className="ww-menu__items">
          <Menu
            mode="inline"
            inlineCollapsed={state.collapsed}
            // Open, the submenus are as the hook says; collapsed, they are antd's own — each opens beside the rail
            // under the pointer and closes behind it.
            {...(state.collapsed ? {} : { openKeys: view.opened, onOpenChange: view.setOpened })}
            selectedKeys={view.selected === "" ? [] : [view.selected]}
            items={antdItems(view.items, view.selected)}
            onClick={view.pick}
          />
        </div>
        {/*
          The edge: a line that is dragged (and double clicked, and moved by the arrow keys). A separator that holds
          the focus is a window splitter to a screen reader: it says how wide the menu is, and between what.
        */}
        <div
          className="ww-menu__resizer"
          data-testid="menu-resizer"
          role="separator"
          aria-orientation="vertical"
          aria-label={`Resize ${viewModel.label}`}
          aria-valuenow={view.width}
          aria-valuemin={limits.rail}
          aria-valuemax={limits.max}
          tabIndex={0}
          data-moves={view.moves}
          {...view.edge}
        >
          <EdgeHint moves={view.moves} />
        </div>
      </nav>
    );
  }

  return implementContract(menuContract, { type: "antd-menu", component: AntdMenu });
}

export const antdMenu = createAntdMenu();
