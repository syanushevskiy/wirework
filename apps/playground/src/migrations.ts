/**
 * The application's own DATA-FORMAT steps
 * (doc/ADR/0017-versioning-and-upgrades.md): what brings a document stored
 * by an older version of THIS application to today's. The host registers
 * them (host/boot.ts) and applies them at its one door.
 *
 * The demo's format is at 2: the status badge's widget type was once
 * `run-badge`. A view a user saved back then still names it; the step
 * brings such a view forward when it is loaded, and nothing else in the
 * application knows the old name.
 */
import { defineMigration, renameWidget, type Migration } from "@wirework/engine";
import { APP_OWNER } from "@wirework/schema";

export const appMigrations: readonly Migration[] = [
  defineMigration({
    owner: APP_OWNER,
    to: 2,
    description: 'The widget type "run-badge" is "status-badge"',
    cell: renameWidget("run-badge", "status-badge"),
  }),
];
