/**
 * The standard `button` of the tables (doc/ADR/0031-row-selection-and-bulk-actions.md):
 * an action the page DESCRIBES — its words, an icon by name, whether it is
 * dangerous, a question asked first — so a row action or a tool of the bar
 * needs no code of its own. In a row it is its icon alone (`compact`), its
 * words the name and the tip; in the bar it is the icon and the words.
 * Render-only: what a press does is whoever renders it, and whether its
 * question is open is useAsking's.
 */
import type { ComponentType, ReactNode } from "react";
import {
  CheckOutlined,
  CloseOutlined,
  CopyOutlined,
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  EyeOutlined,
  FlagOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SendOutlined,
  StopOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { Button, Popconfirm } from "antd";
import type { ActionIcon } from "@wirework/widget-contracts";
import { useAsking } from "../hooks/use-action-button";

/** The icons the contract names, as antd draws them: one missing is a compile error. */
const ICONS: Record<ActionIcon, ComponentType> = {
  check: CheckOutlined,
  close: CloseOutlined,
  delete: DeleteOutlined,
  edit: EditOutlined,
  reload: ReloadOutlined,
  download: DownloadOutlined,
  send: SendOutlined,
  play: PlayCircleOutlined,
  stop: StopOutlined,
  copy: CopyOutlined,
  eye: EyeOutlined,
  flag: FlagOutlined,
};

/** An icon the contract names, drawn — nothing for none: a line of a menu has its words. */
export function actionIcon(icon: ActionIcon | undefined): ReactNode {
  if (icon === undefined) return undefined;
  const Icon = ICONS[icon];
  return <Icon />;
}

export interface ActionButtonProps {
  id: string;
  label: string;
  icon?: ActionIcon | undefined;
  danger: boolean;
  /** A question asked before the press counts. */
  confirm?: string | undefined;
  disabled?: boolean;
  /** Why it cannot be pressed, as its tip — a bulk action with no row selected. */
  reason?: string | undefined;
  /** The icon alone, as a row shows it; a button without an icon of its own then has the standard one. */
  compact: boolean;
  /** A row's button that stays in view without the pointer over its row. */
  pinned?: boolean;
  onAct: () => void;
}

export function ActionButton({
  id,
  label,
  icon,
  danger,
  confirm,
  disabled = false,
  reason,
  compact,
  pinned = false,
  onAct,
}: ActionButtonProps) {
  const { asking, setAsking } = useAsking();
  const Icon = icon === undefined ? (compact ? ThunderboltOutlined : undefined) : ICONS[icon];
  // A row's icon is named by its tip; a button that cannot be pressed says why in it.
  const tip = reason ?? (compact ? label : undefined);
  const button = (asks: boolean) => (
    <Button
      type="text"
      size="small"
      danger={danger}
      disabled={disabled}
      {...(Icon === undefined ? {} : { icon: <Icon /> })}
      // The icon has a name of its own; the button's is its words alone.
      aria-label={label}
      {...(tip === undefined ? {} : { title: tip })}
      data-testid="table-action-button"
      data-id={id}
      // Only a row's button is shown and hidden (styles.css): one that is pinned stays in view — and so does one
      // whose question is open, which the pointer has left its row to answer.
      {...(compact ? { "data-pinned": pinned || asking } : {})}
      // With a question the press only asks: the answer acts.
      {...(asks ? {} : { onClick: onAct })}
    >
      {compact ? null : label}
    </Button>
  );
  return confirm === undefined ? (
    button(false)
  ) : (
    <Popconfirm
      title={confirm}
      okText="OK"
      cancelText="Cancel"
      disabled={disabled}
      onConfirm={onAct}
      onOpenChange={setAsking}
    >
      {button(true)}
    </Popconfirm>
  );
}
