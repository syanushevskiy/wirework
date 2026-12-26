/**
 * A TOOLBAR item of this page's own, `selection-remind` — a tool with a UI
 * no standard `button` has: "Remind…" opens the ways a reminder is sent, and
 * the one chosen tells the page (`act({ by })`), which hears it as the
 * table's `toolbar-action` with the rows selected. Like any bulk action it
 * waits for a row to be selected: the item is handed the selection.
 */
import { BellOutlined } from "@ant-design/icons";
import { Button, Dropdown } from "antd";
import type { TableToolbarItemProps } from "@wirework/antd-widgets";

const WAYS = ["email", "SMS"] as const;

export function RemindItem({ selection, act }: TableToolbarItemProps) {
  return (
    <Dropdown
      trigger={["click"]}
      disabled={selection.keys.length === 0}
      menu={{ items: WAYS.map((by) => ({ key: by, label: `By ${by}`, onClick: () => act({ by }) })) }}
    >
      <Button type="text" size="small" icon={<BellOutlined />} aria-label="Remind">
        Remind…
      </Button>
    </Dropdown>
  );
}
