# Wirework

A config-driven widget and page engine for React. A page is configuration
— view models that place registered widgets in a layout, bind their input
ports to paths in one store, and turn the events they emit into reactions
(write a path, or call a host action). Widgets read the store and emit
events; they never write it. A builder lets people assemble such pages
without writing code, and a host application decides where pages are kept.

## Packages

| Package                                                                                      | What it is                                                                                         |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `@wirework/schema`                                                                           | Contracts, model types and the path rules. Depends on zod only.                                    |
| `@wirework/store`                                                                            | The Store contract on Zustand: path reads, path subscriptions, layered stores.                     |
| `@wirework/events`                                                                           | The widget event bus.                                                                              |
| `@wirework/engine`                                                                           | Registries, page resolution, validation, reactions, tree editing. Framework-free.                  |
| `@wirework/react`                                                                            | The React adapter: `PageView`, `WidgetPreview`, widget and layout-engine definitions, store hooks. |
| `@wirework/widget-contracts`                                                                 | The standard widget kinds (label, button, input, table, …) as contracts without components.        |
| `@wirework/antd-widgets`                                                                     | The standard kinds implemented on Ant Design.                                                      |
| `@wirework/ag-grid`                                                                          | A table on AG Grid's community edition: the infinite table and a filters menu. Lazy.               |
| `@wirework/table-view`                                                                       | Actions for a table the server describes (the view table API).                                     |
| `@wirework/engine-react-grid-layout`, `-gridstack`, `-flexlayout`, `-flex-rows`, `-css-grid` | Layout engine plugins.                                                                             |
| `@wirework/engine-grid`                                                                      | The column grid the two grid engines share: placements, cells, the pure operations.                |
| `@wirework/builder`                                                                          | The page builder as hooks, without a UI library.                                                   |
| `@wirework/antd-builder`                                                                     | The page builder as Ant Design components.                                                         |
| `@wirework/mcp`                                                                              | A Model Context Protocol server over stdio for an application's own tools. No dependency.          |

`apps/playground` is the demo host and the e2e harness; `e2e` the Gherkin
suite; `doc/` the engine's design decisions and coding guidelines.

## Developing

```
pnpm install
pnpm dev          # the playground, port 5173
pnpm check        # typecheck, lint, format check, build, publint, unit tests (with the stories), e2e — everything, in one command
```

The stories of `@wirework/antd-widgets` and `@wirework/antd-builder` run in
Microsoft Edge as part of the unit tests, and the e2e suite drives the
playground in it — the installed Edge, through Playwright's `msedge`
channel (`pnpm --filter e2e exec playwright install msedge` where it is
missing). Edge is the one approved browser.

`playwright-core` carries one patch (`patches/`, applied by `pnpm install`):
Playwright waits for a closed browser's stdio pipes, and Edge's crash
handler inherits the browser's stderr and outlives it by minutes, which
held every e2e run for five minutes per worker at the end. The patch waits
for the browser process's exit instead. Re-check it when Playwright is
upgraded (pnpm refuses to install until the patch is re-recorded).

Inside the workspace every package resolves to its TypeScript source: no
build is needed to develop, test or run the playground.

## For an AI agent

What an agent needs to change a page is generated from the application's
own registries, never written by hand (doc/ADR/0032-ai-instructions.md):

```
pnpm ai:instructions   # writes doc/ai/instructions.md and doc/ai/catalog.json
pnpm ai:check          # fails when they are stale; then checks the MCP server (part of pnpm check)
```

- `doc/ai/instructions.md` — how a page works, the rules, recipes for the
  tables' common changes, and every widget, action and name the application
  has. Read it before changing a page's JSON.
- In the demo the same two files are on the page **AI instructions**
  (`/demo/ai`, in the menu) for anybody: the text drawn to be read, with
  its sections, Copy and Download, and a button for the catalog.
- In the running application an administrator gets the text for ONE page,
  with that page's file in it: ⋯ → Admin → Export AI instructions…, and
  brings the answer back under Import full page….
- An MCP client (`.mcp.json` names the server; doc/ADR/0030-mcp-server.md)
  asks instead of reading: `guide`, `catalog_find`, `catalog_get`,
  `page_get`, and `page_check`, which checks a draft page file as Import
  would — before it is written.

## Publishing

The packages are proprietary (`UNLICENSED`) and published with restricted
access. `pnpm build` emits every package's `dist/` (JavaScript, declaration
files and source maps, `tsconfig.build.json`); each package's
`publishConfig` points consumers at `dist/` while the workspace keeps using
`src/`. Then, from the root:

```
pnpm build
pnpm -r publish
```

`@wirework/view-data-models-examples` (fixtures), the playground and the
e2e suite are private and never published.
