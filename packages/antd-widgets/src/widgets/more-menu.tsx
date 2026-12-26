/**
 * THREE DOTS that open a menu — at the end of a line of the column menu, and
 * a row's standard `menu` action. They say what they are in a TIP while the
 * pointer is over them ("More actions", or what the page configured); a
 * PRESS opens the menu and a press closes it, and so does a press anywhere
 * outside the menu, a choice in it and Escape. While the menu is open the
 * tip is not drawn over it.
 *
 * Render-only: whether the menu is open is useMoreMenu's.
 */
import type { ReactNode } from "react";
import { MoreOutlined } from "@ant-design/icons";
import { Button, Dropdown, Tooltip } from "antd";
import { useMoreMenu } from "../hooks/use-more-menu";

export interface MoreMenuItem {
  key: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
}

export interface MoreMenuProps {
  /** What the dots are called for a screen reader — which line's or row's they are, where there are many. */
  name: string;
  /** What they say under the pointer. */
  tip: string;
  items: readonly MoreMenuItem[];
  onChoose: (key: string) => void;
  testId: string;
  className?: string;
  /**
   * A ROW's dots, which are in view only under the pointer: whether they stay in view anyway. Their open menu keeps
   * them in view either way — the pointer has left the row for it. Left out where nothing hides the dots.
   */
  pinned?: boolean;
}

export function MoreMenu({ name, tip, items, onChoose, testId, className, pinned }: MoreMenuProps) {
  const { open, onOpenChange } = useMoreMenu();
  return (
    // The tip is the closed menu's: an open one says more than it.
    <Tooltip title={tip} {...(open ? { open: false } : {})}>
      <Dropdown
        trigger={["click"]}
        open={open}
        onOpenChange={onOpenChange}
        placement="bottomRight"
        menu={{
          items: items.map(({ key, label, icon, danger }) => ({
            key,
            label,
            // An icon has a name of its own ("delete"): a line is named by its words alone.
            icon: icon === undefined ? undefined : <span aria-hidden="true">{icon}</span>,
            danger: danger === true,
          })),
          onClick: ({ key }) => onChoose(key),
        }}
      >
        <Button
          type="text"
          size="small"
          icon={<MoreOutlined />}
          {...(className === undefined ? {} : { className })}
          aria-label={name}
          aria-haspopup="menu"
          aria-expanded={open}
          data-testid={testId}
          data-open={open}
          {...(pinned === undefined ? {} : { "data-pinned": pinned || open })}
        />
      </Dropdown>
    </Tooltip>
  );
}
