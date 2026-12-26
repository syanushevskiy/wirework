/**
 * ALL antd-menu logic lives here (guidelines: render-only components): the
 * items (the port's, or the setting's), which one is current, a pick as the
 * `selected` intent — and HOW WIDE the menu is: its edge dragged, double
 * clicked or moved by the keyboard (menu-width.ts decides what each leaves),
 * the result kept in local storage under the menu's key and read back when
 * the menu appears.
 */
import {
  useCallback,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import type { Emit, PortDefinition, ReadableStore } from "@wirework/schema";
import { usePort } from "@wirework/react";
import { MENU_RAIL_WIDTH, menuAncestorsOf, menuLeaves, type MenuItem } from "@wirework/widget-contracts";
import {
  draggedTo,
  loadState,
  menuLimits,
  movesOf,
  saveState,
  shownWidth,
  startState,
  stateKeyOf,
  stepped,
  toggled,
  type MenuLimits,
  type MenuMoves,
  type MenuState,
} from "../menu-width";
import type { MenuEvents } from "../widgets/antd-menu";

/** How far one press of an arrow key moves the edge, px. */
const KEY_STEP = 16;
/** How far the pointer moves, px, before the edge is being dragged — less is a click, or a hand that trembles. */
const DRAG_STARTS = 3;

export interface MenuSettings {
  label: string;
  items: readonly MenuItem[];
  width: number;
  minWidth: number;
  maxWidth: number;
  stateKey?: string | undefined;
}

/** What a pick carries besides the item's key: the click itself, when a pointer made it. */
export interface MenuPick {
  key: string;
  domEvent: { preventDefault: () => void; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean };
}

export interface MenuView {
  items: readonly MenuItem[];
  /** The current item's key; "" when none is. */
  selected: string;
  /** The keys of the submenus that are open, and the way to say which are (antd's `onOpenChange`). */
  opened: string[];
  setOpened: (keys: string[]) => void;
  state: MenuState;
  limits: MenuLimits;
  /** How wide the menu is now, px. */
  width: number;
  moves: MenuMoves;
  dragging: boolean;
  pick: (pick: MenuPick) => void;
  /** Collapse the menu, or open a collapsed one at the width it had — the button's press and the edge's double click. */
  toggle: () => void;
  /** The edge's own handlers: a drag, a double click, the keyboard. */
  edge: {
    onPointerDown: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerMove: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel: (event: ReactPointerEvent<HTMLElement>) => void;
    onLostPointerCapture: (event: ReactPointerEvent<HTMLElement>) => void;
    onDoubleClick: () => void;
    onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  };
}

/** A click the browser should have for itself: a link opened in another tab or window. */
const forTheBrowser = ({ domEvent }: MenuPick): boolean =>
  domEvent.metaKey === true || domEvent.ctrlKey === true || domEvent.shiftKey === true || domEvent.altKey === true;

export function useMenu(
  store: ReadableStore,
  emit: Emit<MenuEvents>,
  paths: { selected?: string | undefined; items?: string | undefined },
  ports: { selected: PortDefinition<string>; items: PortDefinition<MenuItem[]> },
  settings: MenuSettings,
): MenuView {
  // Validated by the contract's ports: a malformed value shows the default, never a crash.
  const selected = usePort(store, paths.selected, ports.selected) ?? "";
  const items = usePort(store, paths.items, ports.items) ?? settings.items;

  // WHICH SUBMENUS ARE OPEN: the ones the user opened, and always those that LEAD to the current item — the one
  // that holds it and every submenu that one is in. They open when the item becomes current (a pick, an address
  // typed), and the user may close them again.
  // (State derived while rendering — react.dev, "You might not need an effect".)
  // They open when the item BECOMES current — the current item changed, or the items did and now hold it (a host
  // whose items arrive after the menu: the user's roles came) —, never again while both stay as they are.
  const holders = useMemo(() => menuAncestorsOf(items, selected), [items, selected]);
  // A key is one path segment: it holds no slash, so the joined keys name one chain only.
  const chain = holders.join("/");
  const [opened, setOpened] = useState<string[]>(holders);
  const [shownFor, setShownFor] = useState({ selected, chain });
  if (shownFor.selected !== selected || shownFor.chain !== chain) {
    setShownFor({ selected, chain });
    const closed = holders.filter((key) => !opened.includes(key));
    if (closed.length > 0) setOpened([...opened, ...closed]);
  }

  const limits = useMemo(
    () => menuLimits(settings.minWidth, settings.maxWidth, MENU_RAIL_WIDTH),
    [settings.minWidth, settings.maxWidth],
  );
  const key = stateKeyOf(settings.stateKey ?? settings.label);

  // Local storage is read once per key; from then on the state is React's, written through when the user is done.
  // (State derived while rendering — react.dev, "You might not need an effect": another key, another menu's state.)
  const [kept, setKept] = useState(() => ({ key, state: loadState(key, limits) }));
  if (kept.key !== key) setKept({ key, state: loadState(key, limits) });
  // Until the user touches the edge the menu is as the page says; and whatever is kept stays inside today's limits.
  const state = useMemo(
    () => startStateOf(kept.key === key ? kept.state : undefined, settings.width, limits),
    [kept, key, settings.width, limits],
  );

  const keep = useCallback(
    (next: MenuState) => {
      setKept({ key, state: next });
      saveState(key, next);
    },
    [key],
  );

  // A drag: where the pointer went down, and the menu as it was then — what a menu collapsed by the drag opens at.
  const drag = useRef<{ x: number; before: MenuState; last: MenuState } | undefined>(undefined);
  const [dragging, setDragging] = useState(false);
  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { x: event.clientX, before: state, last: state };
      setDragging(true);
    },
    [state],
  );
  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const going = drag.current;
      if (going === undefined) return;
      const by = event.clientX - going.x;
      // A hand that trembles on a click — or between the two of a double click — has not dragged anything.
      if (going.last === going.before && Math.abs(by) < DRAG_STARTS) return;
      const next = draggedTo(shownWidth(going.before, limits) + by, going.before, limits);
      going.last = next;
      // While it is dragged the state is shown, not stored: one write when the pointer lets go.
      setKept({ key, state: next });
    },
    [key, limits],
  );
  // The pointer let go — or the browser took it away without saying so (the capture lost): the drag is over.
  const onPointerUp = useCallback(() => {
    const going = drag.current;
    if (going === undefined) return;
    drag.current = undefined;
    setDragging(false);
    if (going.last !== going.before) saveState(key, going.last);
  }, [key]);
  // The browser called the drag off (a touch that became a scroll): the menu is as it was before it.
  const onPointerCancel = useCallback(() => {
    const going = drag.current;
    if (going === undefined) return;
    drag.current = undefined;
    setDragging(false);
    setKept({ key, state: going.before });
  }, [key]);

  const toggle = useCallback(() => keep(toggled(state)), [keep, state]);
  const onKeyDown = useCallback(
    (event: ReactKeyboardEvent<HTMLElement>) => {
      const next =
        event.key === "ArrowLeft"
          ? stepped(state, -KEY_STEP, limits)
          : event.key === "ArrowRight"
            ? stepped(state, KEY_STEP, limits)
            : event.key === "Enter"
              ? toggled(state)
              : undefined;
      if (next === undefined) return;
      event.preventDefault();
      keep(next);
    },
    [keep, state, limits],
  );

  // The widget only EMITS; the page's reaction goes where the item leads.
  const pick = useCallback(
    (picked: MenuPick) => {
      const item = menuLeaves(items).find((candidate) => candidate.key === picked.key);
      // An item shown and not to be used (antd takes no press on one; this is the rule itself, whoever asks).
      if (item === undefined || item.disabled === true) return;
      // A link opened in another tab is the browser's: the page neither follows it nor hears of it.
      if (item.href !== undefined && forTheBrowser(picked)) return;
      picked.domEvent.preventDefault();
      emit("selected", item.href === undefined ? { key: item.key } : { key: item.key, href: item.href });
    },
    [emit, items],
  );

  const edge = useMemo(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp,
      onPointerCancel,
      onLostPointerCapture: onPointerUp,
      onDoubleClick: toggle,
      onKeyDown,
    }),
    [onPointerDown, onPointerMove, onPointerUp, onPointerCancel, toggle, onKeyDown],
  );

  return {
    items,
    selected,
    opened,
    setOpened,
    state,
    limits,
    width: shownWidth(state, limits),
    moves: movesOf(state, limits),
    dragging,
    pick,
    toggle,
    edge,
  };
}

/** The state kept, brought inside the limits — or, with none kept, the page's own width, open. */
function startStateOf(kept: MenuState | undefined, width: number, limits: MenuLimits): MenuState {
  const start = startState(kept?.width ?? width, limits);
  return kept === undefined ? start : { width: start.width, collapsed: kept.collapsed };
}
