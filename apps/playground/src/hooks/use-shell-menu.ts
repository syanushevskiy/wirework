/**
 * The playground's MENU — the standard `menu` widget, mounted by the host
 * itself beside the pages (`WidgetMount`, doc/ADR/0025-menu.md): the shell is
 * no page of the view models, so it gives the widget what a page's cell
 * would have got. A small store of the shell's own holds two things the
 * widget's ports read:
 *
 *  - `shell.page` — which item is the current one. The URL is the state;
 *    the store only repeats it.
 *  - `shell.menu` — the ITEMS, which are the host's to decide: the menu of
 *    the user who is signed in (shell-menu.ts, by the roles the session
 *    answered with — "Sign in as" changes them, and the menu with them).
 *
 * The widget's `selected` event is answered here, by the router: a menu
 * entry is a link, and the route's loader opens the page visit (host/router.tsx)
 * — also when the page picked is the one already open.
 */
import { useEffect, useMemo, useState } from "react";
import { useLocation, useMatches, useNavigate } from "react-router";
import { z } from "zod";
import { eventFilter, type ReadableStore } from "@wirework/schema";
import { createEventBus } from "@wirework/events";
import { createStore } from "@wirework/store";
import { useStorePath } from "@wirework/react";
import { antdMenu } from "@wirework/antd-widgets";
import { entryAt, menuFor } from "../shell-menu";

/** The mount's name: the cell its events say they come from. */
export const SHELL_MENU = "menu";
const SELECTED = "shell.page";
const ITEMS = "shell.menu";
/** Where the session puts the roles of the user who is signed in (doc/ADR/0012-roles.md). */
const ROLES = "app.user.roles";
const rolesSchema = z.array(z.string());

/** The menu as a page's template would write it: its items come from the store. */
const VIEW_MODEL = {
  inputs: { selected: SELECTED, items: ITEMS },
  label: "Pages",
  stateKey: "playground",
  width: 240,
  minWidth: 160,
  maxWidth: 400,
  items: [],
};

/** A store as this hook reads it: something that answers `get` and `subscribe` — what a page visit holds (host/router.tsx). */
const storeSchema = z.custom<ReadableStore>(
  (store) =>
    typeof store === "object" &&
    store !== null &&
    "get" in store &&
    typeof store.get === "function" &&
    "subscribe" in store &&
    typeof store.subscribe === "function",
);

/** What a page route's loader returns has the visit's store: the application's state is read there. */
const visitStore = (data: unknown): ReadableStore | undefined =>
  z.object({ store: storeSchema }).safeParse(data).data?.store;

export function useShellMenu() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // One store and one bus for the shell, made with it: nobody has signed in yet, so the menu is a stranger's.
  const [{ store, bus }] = useState(() => {
    const stranger = menuFor([]);
    return {
      store: createStore({ shell: { page: entryAt(pathname, stranger), menu: stranger } }),
      bus: createEventBus(),
    };
  });

  // WHO IS SIGNED IN: the roles are in the store of the page that is open (the session's state is under every
  // demo page; the builder has no session). They are data from elsewhere: read as a list of names, or as none —
  // and kept as that list's JSON, so an unchanged list is the same value however often it is read.
  const open = useMatches()
    .map((match) => visitStore(match.loaderData))
    .filter((found) => found !== undefined)
    .at(-1);
  const told = rolesSchema.safeParse(useStorePath<unknown>(open ?? store, ROLES));
  const roles = JSON.stringify(told.success ? told.data : []);
  const items = useMemo(() => menuFor(rolesSchema.parse(JSON.parse(roles))), [roles]);
  useEffect(() => store.set(ITEMS, items), [store, items]);

  // The address changed (a menu pick, Back, a link on a page) or the user did: the current item is the one of THEIR
  // menu at this address — none when their menu does not list it. An external store is synchronised in an effect:
  // it is not React's state.
  const page = entryAt(pathname, items);
  useEffect(() => store.set(SELECTED, page), [store, page]);

  // The widget only says which item was picked; going there is the host's.
  useEffect(
    () =>
      bus.subscribe(eventFilter(antdMenu, "selected", { cell: SHELL_MENU }), ({ payload }) => {
        if (payload.href !== undefined) void navigate(payload.href);
      }),
    [bus, navigate],
  );

  return useMemo(() => ({ definition: antdMenu, viewModel: VIEW_MODEL, store, bus, name: SHELL_MENU }), [store, bus]);
}
