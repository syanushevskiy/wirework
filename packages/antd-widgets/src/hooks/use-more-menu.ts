/**
 * THREE DOTS that open a menu (widgets/more-menu.tsx) — the dots at the end
 * of a line of the column menu, and a row's standard `menu` action:
 *
 *  - WHETHER THE MENU IS OPEN is state here, said by antd's Dropdown: a press
 *    on the dots opens it and a press closes it, as do a press anywhere
 *    outside the menu, a choice in it and Escape. The dots' tip ("More
 *    actions") needs to know: it is for the pointer resting on dots whose
 *    menu is closed, and is not drawn over the menu.
 *  - A ROW'S MENU (`useRowMenu`): its params read as the contract says
 *    (`rowMenuSchema` — wrong ones show no dots, and the console says why),
 *    and an item's QUESTION (`confirm`) asked before the choice counts.
 */
import { useCallback, useState } from "react";
import { rowMenuSchema, type RowMenu } from "@wirework/widget-contracts";
import { useActionButton } from "./use-action-button";

export interface MoreMenuView {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function useMoreMenu(): MoreMenuView {
  const [open, onOpenChange] = useState(false);
  return { open, onOpenChange };
}

type RowMenuItem = RowMenu["items"][number];

export interface RowMenuView {
  menu: RowMenu;
  /** The item whose question is open, until it is answered. */
  asking: RowMenuItem | undefined;
  /** An item of the menu was chosen: it acts — or asks first. */
  choose: (id: string) => void;
  /** The question's answers: OK acts, anything else does not. */
  confirm: () => void;
  cancel: () => void;
}

export function useRowMenu(
  params: Record<string, unknown>,
  act: (detail?: Record<string, unknown>) => void,
): RowMenuView | undefined {
  const menu = useActionButton(rowMenuSchema, params, "menu");
  const [asking, setAsking] = useState<RowMenuItem>();

  const choose = useCallback(
    (id: string) => {
      const item = menu?.items.find((candidate) => candidate.id === id);
      if (item === undefined) return;
      if (item.confirm === undefined) act({ id });
      else setAsking(item);
    },
    [menu, act],
  );
  const confirm = useCallback(() => {
    if (asking !== undefined) act({ id: asking.id });
    setAsking(undefined);
  }, [asking, act]);
  const cancel = useCallback(() => setAsking(undefined), []);

  return menu === undefined ? undefined : { menu, asking, choose, confirm, cancel };
}
