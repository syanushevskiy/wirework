/**
 * What the playground's stores START with, beside a page's own data
 * (`pages/<page>/page.ts`): the state a session of the demo application
 * starts from, and the builder's one page — fixtures of this demo. A page's
 * VIEW MODELS are not here: they are its folder's (src/pages), and the
 * store gets them when the page opens.
 */
import { builderViewModels, demoAppState, demoUserViewModels } from "@wirework/view-data-models-examples";
import type { PlaygroundPage } from "./boot";

declare global {
  interface Window {
    /** A test's stand-in for what the server has stored as the user's views: any document, of any data format. */
    wireworkSavedViews?: unknown;
  }
}

/** The application's long-lived state: the user's own views and their settings; the user, the permissions and the lists arrive with the session request. */
export const sessionState = (): Record<string, unknown> => ({
  // What a server would hand back as the user's saved views. A test puts a document of its own there before the
  // application starts (`window.wireworkSavedViews`) — one saved long ago, or by a newer version
  // (doc/ADR/0017-versioning-and-upgrades.md).
  userViewModels: window.wireworkSavedViews ?? demoUserViewModels,
  ...demoAppState,
});

/** The roles the builder page grants from the start (doc/ADR/0012-roles.md): a builder adds more in the toolbar. */
export const BUILDER_ROLES = ["app-user", "admin"] as const;

/**
 * The builder: configuration of an empty page and NO data — the store fills
 * up only with what the added widgets write — plus the roles the
 * application grants (`app.lists.roles`), configuration too, so the
 * toolbar offers them from the start. Building is work on the SHARED page,
 * so the overlay starts off; the visitor turns it on to personalise.
 */
export const builderPage: PlaygroundPage = {
  initialState: () => ({
    viewModels: builderViewModels,
    userViewModels: {},
    app: { lists: { roles: [...BUILDER_ROLES] } },
  }),
  userOverlayOnOpen: false,
};
