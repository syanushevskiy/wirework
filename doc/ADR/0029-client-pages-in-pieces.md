# ADR-0029: Client pages in small pieces — how an agent adds a page, and what belongs to a template, a page or everybody

- **Status:** Accepted — partly built (the layout, the lists and the common registration, with the demo in them; scope held by the checks, looks and the tool not)
- **Deciders:** the product owner

## 1. Decision

A client's application is made of PIECES — one widget, one table cell,
one action: one folder, one name, one job. What extends a widget is filed
and listed under it. A page's folder holds its pieces and ONE file that
lists them; `common/` holds everybody's; one function registers every
list and knows each piece's scope. Built, the demo being the example: the
layout, the lists, the registration. Not built: scope held by the checks
and the builder, looks, the tool.

## 2. Problem

**Goal.** A customer wants a new page, or a change to one, and an AI
assistant does most of the work. For that to be quick and safe, the
project is organised so that the assistant — or a new developer — always
knows where a new thing goes, adds it in one small place, and cannot
break other pages while doing it.

**Context.** A page is mostly configuration. But nearly every customer's
page also needs a little code of its own: a special table cell, a button
on a row, a piece of logic for a click. Until now all such code, for all
pages, was switched on in one big file, and the code of one page was
spread over many folders.

A person can live with that. An AI assistant cannot: it edits the shared
files, copies instead of reusing, and has no way to know what it forgot.
And a mistake in a shared file breaks every page.

**Scope.**

- In: how the folders of a customer's application are organised; how a
  page adds its own widgets, table cells, toolbar buttons, filters,
  logic and styles; things that belong to one page, to one layout of a
  page, or to all pages; one common way to switch all of it on; the
  steps and rules an AI assistant follows.
- Not in: the JSON of a page itself (ADR-0014 says how that is written);
  the outer shell of the application — its menu and addresses
  (ADR-0023).

**Acceptance criteria.**

- Each custom thing is one small folder with one job and one name.
- Adding one means: make the folder, add one line to that page's list.
  No shared file is edited.
- Things that extend a widget — a table's cells and toolbar buttons, for
  example — are kept together under that widget.
- The folder shows whether a thing belongs to one page or to all pages,
  and moving it from one to the other does not rename it.
- If something is wrong — a name used twice, a thing in the wrong list —
  the application refuses to start and says exactly what.
- Our demo application is organised this way, so there is a working
  example to copy.
- Customers who do not work this way are not affected.

What the decision answers:

- **Registration was one file.** The demo's `install.ts` registered every
  contract, widget, engine, action and predicate of every page, and built
  the servers too.
- **Nothing is "of a page".** The registries are global and sealed at
  boot; the builder offers every widget and action on every page
  (ADR-0005's `scope` is not built).
- **Table extras were not pieces of anything.** Cells, toolbar items, row
  actions and menu filters were maps handed to a table's factory by hand.
  A name a page uses that nobody gave is still a console warning when the
  table renders; no boot check sees it.
- **One widget was spread over three folders** (`contracts/`, `hooks/`,
  `widgets/`), a page's own things over six places (ADR-0023).
- **There is no page style**, and what opens outside the page — menus,
  tips, dialogs — is outside any selector of the page.
- **ADR-0023 declined the page as a slice**: its locality was "a
  convention, not the engine's", and what two pages share only grows.
  ADR-0014 gives an agent a catalog and a check for a page's JSON, and
  says nothing about code.

An agent needs what a person tolerates the lack of: one place for each
sort of thing, one way to register it, a worked example to copy, and a
check that says what it forgot.

## 3. Details

### What is built

The demo application (`apps/playground/src/`) is in this layout, and the
library has what the layout needs to register:

| Built                                                                                                                                                                     | Where                                                                                     |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| A piece, an extension point, the collected pieces, as data                                                                                                                | `@wirework/schema` (`contracts/pieces.ts`: `defineExtensionPoint`, `extensionOf`)         |
| The points declared                                                                                                                                                       | `@wirework/widget-contracts` (`extension-points.ts`), `@wirework/ag-grid` (`contract.ts`) |
| The lists and the common registration: `definePieces`, `only`, `collectPieces`, `registerPieces`, `actionsOf`, `definePredicate`, `defineAppearance`, `defineWidgetPiece` | `@wirework/engine` (`pieces.ts`)                                                          |
| The typed helpers, and factories that take `{ pieces }`                                                                                                                   | `@wirework/antd-widgets` (`pieces.ts`), `@wirework/ag-grid`                               |
| The reference: `common/`, every page's `page.ts` and `pieces.ts`, `services.ts`, `migrations.ts`, `host/boot.ts`                                                          | `apps/playground/src/`                                                                    |

What `collectPieces` refuses, by name, at boot: a layout it does not
read, an owner listed twice, a piece in the wrong list, a name that is
malformed, reserved, retired, without a namespace or used twice, a
standard name taken without `replaces`, a piece with no description, an
action whose service the application has not.

Everything else in this record is designed and not built — "Not built,
and not in this record" lists it. Until the scaffolds exist, a piece is
added by hand: its folder, and its line in `pieces.ts`.

### Add a table cell — all of it

```
pnpm new:piece table/cells invoices-amount
```

writes three files in `pages/invoices/table/cells/amount/` — the
component, `index.ts`, a failing test — and one line in
`pages/invoices/pieces.ts`. The author fills the component and the test,
and names the cell where the page's JSON has the column:

```json
{ "amount": { "cell": { "kind": "custom", "name": "invoices-amount" } } }
```

`pnpm pieces:check` says what is missing. The rest of this record is what
the other sorts are, where each goes, and what holds the rules.

### The words

| Word          | Is                                                                                                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Piece**     | One registered thing with one job, in one folder, with one name. Its SORT is the folder it sits in                                                                                                                          |
| **Extension** | A piece for one of a widget's POINTS: a table's cell, toolbar item, row action or menu filter; the menu's icon. A point is `<widget>/<point>` (`table/cells`); its extensions are filed, listed and shown under that widget |
| **Name**      | What a page's JSON says to use the piece (`invoices-amount`). It is stored in pages and in people's own views, so it is never changed                                                                                       |
| **Scope**     | Where a piece may be used: every page (`common/`), one page (`pages/<page>/`), or what one template of that page shows (`pages/<page>/templates/<template>/`)                                                               |
| **Template**  | A page's template, as everywhere in Wirework (`default`, `manager`). A WIDGET's template is always written "widget template"                                                                                                |
| **Look**      | A named stylesheet a page template asks for. (An APPEARANCE, ADR-0008, is how a conditional widget animates in.)                                                                                                            |

Two rules carry the rest:

1. **The page's JSON composes; code is leaves.** A piece does one thing.
   What happens next is the next reaction in the page's JSON, not a call
   inside the piece.
2. **A piece starts at the narrowest scope that works** and is widened by
   moving its folder. Its name stays.

### The folders

One client's application, whole — `apps/billing/`, one page, every file
there is. The files that REGISTER are marked; "A page, whole" and "The
common registration" below show what is in them.

```
apps/billing/
  src/
    main.tsx                       starts the host
    host/                          the template: written once, does not grow with the pages
      boot.ts                      REGISTERS — the registries, the library's own, every list; then seals
      router.tsx                   the routes, from every page's page.json
    devtools/                      deletable
    theme.ts                       the antd theme and the tokens: every colour, size and space
    wirework.css                   the library's stylesheets, in order
    migrations.ts                  the application's own data-format steps (ADR-0017)
    services.ts                    REGISTERS — what an action may be given, and `defineAction` typed for it
    api/
      invoices-api.ts              one client a server
      fake/
        invoices-api.ts            its fake, for the tests and a preview
    common/                        pieces any page may use
      pieces.ts                    REGISTERS — the list of everybody's pieces
      names.json                   the namespaces, the retired and the legacy names (written by the scaffolds)
      predicates/                  named by a "when"
        is-past.ts  is-past.test.ts
      table/                       what extends the TABLES
        cells/                     named by a column's "cell"
          copy/
            copy-cell.tsx  use-copy-cell.ts  index.ts  copy-cell.test.tsx
        toolbar-items/             named by a table's "toolbar"
          refresh/                 replaces the standard "refresh"
            refresh-item.tsx  index.ts  refresh-item.test.tsx
      menu/                        what extends the MENU
        icons/                     named by a menu item's "icon"
          invoice/
            invoice-icon.tsx  index.ts
    pages/
      index.ts                     REGISTERS — finds every page: its four JSON files and its pieces.ts
      invoices/
        page.json                  the page itself (ADR-0011): its name and route,
        viewModel.json               its templates and reactions,
        roles.json                   what every role says,
        widgets.json                 its widgets' templates
        page.ts                    what a visit starts with and what runs when it opens (ADR-0023)
        pieces.ts                  REGISTERS — the list of this page's pieces, the ONLY place they are named
        page.css                   the look of EVERY template of this page
        actions/                   named by a reaction's "call"
          send-reminder.ts  send-reminder.test.ts
        looks/                     named by a page template's "look"
          contrast/
            contrast.css  index.ts  contrast.test.tsx
        table/                     what this page adds to TABLES
          cells/
            amount/
              amount-cell.tsx      the component: render only
              use-amount-cell.ts   its logic, all of it
              amount-cell.css      its style
              index.ts             the piece: name, description, component
              amount-cell.test.tsx
          row-actions/             named by a table's "rowActions"
            remind/
              remind-action.tsx  index.ts  remind-action.test.tsx
          menu-filters/            named by the grid table's "filtersMenu"
            overdue/
              overdue-filter.tsx  use-overdue-filter.ts  index.ts  overdue-filter.test.tsx
        templates/
          manager/                 pieces only the template "manager" shows: the same folders
            actions/
              export.ts  export.test.ts
            table/
              toolbar-items/
                export/
                  export-item.tsx  index.ts  export-item.test.tsx
  e2e/features/pages/
    invoices.feature               the page's scenario, written by a tester
```

The folders this page does not have yet — `widgets/`, `predicates/`,
`appearances/`, `table/toolbar-items/` of its own, `shared/` (plain
functions two pieces of the page use; no piece) — sit beside the ones
shown, under the same names.

- A folder is absent until its first piece.
- **Imports.** A page's folder imports its own files, `@app/common`,
  `@app/services` (two aliases, so a moved folder's imports do not
  change) and the libraries the application already has. Never another
  page, never `host/`. `common/` imports no page. ESLint holds this as an
  ALLOW-list.
- `api/`, `services.ts` and `theme.ts` are not pieces. Each has an owner.
- What stays in `host/`: the standard contracts and engines. And the way
  out when the layout does not fit: `host/extra.ts` registers by hand,
  and the check reports how much is there.
- **Replacing a STANDARD item** (a bare name such as `refresh`) is a
  piece in `common/` that says `replaces: "refresh"`, and for which
  widgets if not all. The check lists every replacement.

### The sorts

Folder, helper and the JSON key that names the piece say the same word.

What a page (or `common/`) has of its own:

| Folder         | Helper              | It is given                                                          | It may                                                 | A page's JSON names it                         |
| -------------- | ------------------- | -------------------------------------------------------------------- | ------------------------------------------------------ | ---------------------------------------------- |
| `widgets/`     | `defineWidgetPiece` | `viewModel`, a read-only `store`, `emit`                             | read its ports, emit its events                        | a cell's `"widget"`                            |
| `actions/`     | `defineAction`      | `event`, `args` (the parsed `with`), `store`, `signal`, its services | call a server through a service, write the page's data | a reaction's `{ "call": …, "with": … }`        |
| `predicates/`  | `definePredicate`   | the value at the path, the argument                                  | answer yes or no; nothing else                         | a `when`'s `"is"`                              |
| `appearances/` | `defineAppearance`  | — (its CSS holds `@keyframes ww-<name>`)                             |                                                        | a widget template's `"appear"` / `"disappear"` |
| `looks/`       | `defineLook`        | — (its CSS)                                                          |                                                        | a page template's `"look"`                     |

What EXTENDS a widget, grouped under it. The point's id is its folder:

| Point (folder)        | Accepted by                          | Helper                   | Its component is given                                         | It may                                                                        | A page's JSON names it                                  |
| --------------------- | ------------------------------------ | ------------------------ | -------------------------------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------------------- |
| `table/cells`         | the three tables, and `descriptions` | `defineTableCell`        | `text`, `row`, `params`                                        | render                                                                        | a column's `"cell": { "kind": "custom", "name": … }`    |
| `table/toolbar-items` | the three tables                     | `defineTableToolbarItem` | `params`, `loading`, `filtered`, `refresh()`, `resetFilters()` | reload the table, clear its filters — and, once built, `act(detail)` (below)  | a table's `"toolbar": [{ "name": … }]`                  |
| `table/row-actions`   | the three tables                     | `defineTableRowAction`   | `row`, `rowKey`, `params`, `act(detail?)`                      | tell the page: the table emits `row-action` with `{ name, key, row, detail }` | a table's `"rowActions": [{ "name": … }]`               |
| `table/menu-filters`  | the grid table                       | `defineTableMenuFilter`  | `params`, `choice`, `choose(property, next)`, `keepsPeriods`   | read what the table is filtered by, change ONE property's choice              | a table's `"filtersMenu": [{ "name": …, "params": … }]` |
| `menu/icons`          | `menu`                               | `defineMenuIcon`         | —                                                              | render                                                                        | a menu item's `"icon"`                                  |

- **A point is declared once, as data, by the package that owns the
  CONTRACT** — never by one implementation of it: `table/cells`,
  `table/toolbar-items`, `table/row-actions` and `menu/icons` in
  `@wirework/widget-contracts`; `table/menu-filters` in `@wirework/ag-grid`,
  whose contract has the filters menu. The declaration is the point's
  id, the contract kinds that ACCEPT it, and the standard names it has
  already. A contract built on another's settings — the grid table's, on
  the infinite table's — accepts the points those settings mark. A
  second table library reads the same points.
- **Where a name is written is marked in the schema**, not found by
  code: the setting that holds one is `extensionName("table/cells")`, and
  so is an action's argument that carries one (`table-view/load`'s
  `with.columns.<id>.cell`). Validation, the builder and the catalog
  find names by walking the schemas they walk already. A name written
  for a widget that does not accept its point — a menu filter on the
  plain table — is an error.
- The helper typed for a component is the implementation's
  (`defineTableCell` from `@wirework/antd-widgets`, its props
  `TableCellProps`). What it makes is a piece FOR the point.
- A widget's piece is `defineWidgetPiece({ contract, definition })`: the
  two are registered together. (`defineWidget` is taken — it is
  `@wirework/react`'s helper for a definition written by hand.)
- **An extension's folder, its helper and its place in the list begin
  with its widget.** Nothing about a table is filed beside a page's
  actions, and a second widget that takes extensions is one more group,
  not more siblings.
- Declaring a point is the library's own for now. A client's widget that
  wants extensions of its own waits until the library's points have
  been through a release: an extension system published early is one
  rewritten later.
- The catalog (ADR-0014) gains "Extension points": each with the widgets
  that accept it, what its component is given, its standard names and
  the registered ones with their scope. It is where an author learns
  what can be extended.
- A column's `cell` is written where the columns are: a table's `columns`
  setting, a `descriptions` widget's items, or — for a table the server
  describes — `table-view/load`'s `with.columns.<id>.cell`.
- **Files of a piece.** A component sort: the component (render only),
  `index.ts` (the `define…` call, the default export), a test — plus
  `use-<name>.ts` when there is logic (ALL of it goes there,
  `doc/guidelines.md`) and `<name>.css` when it has a style. A widget
  also has `contract.ts`. An action or a predicate is one file and its
  test. Every piece has a `description`: the builder and the agent's
  catalog show it.
- **A toolbar item cannot start anything today**: it reloads or clears.
  The library change this record asks for: it gets `act(detail?)` as a
  row action has, and the table emits `toolbar-action` with
  `{ name, detail }`. Until then a button that DOES something is a
  `button` widget in a cell with a reaction — JSON, no piece.
- A table's rows styled by their data (a red row) are no sort: the
  tables have no such setting. It is a request to the library.

### A page, whole

The link between a PAGE template and a WIDGET template is one line: a
cell's `model` and `template`. "For the template `manager`" means: what
the page template `manager` shows — its cells' widgets, and the widget
templates those cells point at.

**The page's JSON.** `page.json` is the page's name and route;
`roles.json` is `{}` until a role says something.

```json
// pages/invoices/page.json
{
  "kind": "wirework-page",
  "version": 1,
  "page": "invoices",
  "route": { "path": "/invoices", "title": "Invoices", "menu": true }
}
```

```json
// pages/invoices/viewModel.json — two page templates; "manager" shows the table by its widget template "manager"
{
  "templates": {
    "default": {
      "engine": "flex-rows",
      "rows": [
        {
          "cells": [
            {
              "id": "table-invoices",
              "widget": "ag-grid-table",
              "model": "widgets.invoices.table",
              "template": "default"
            }
          ]
        }
      ]
    },
    "manager": {
      "engine": "flex-rows",
      "look": "invoices-contrast",
      "rows": [
        {
          "cells": [
            {
              "id": "table-invoices",
              "widget": "ag-grid-table",
              "model": "widgets.invoices.table",
              "template": "manager"
            }
          ]
        }
      ]
    }
  }
}
```

```json
// pages/invoices/widgets.json — the table's two widget templates; a widget template is written whole
{
  "widgets.invoices.table": {
    "default": {
      "inputs": { "rows": "invoices.data", "loading": "invoices.loading", "columns": "invoices.columns" },
      "filtersMenu": [{ "name": "invoices-overdue", "params": { "label": "Overdue", "properties": ["status"] } }],
      "rowActions": [{ "name": "invoices-remind" }],
      "on": {
        "load": [
          {
            "call": "table-view/load",
            "with": {
              "url": "/api/v1/view/invoices",
              "into": "invoices",
              "columns": { "amount": { "cell": { "kind": "custom", "name": "invoices-amount" } } }
            }
          }
        ],
        "row-action": [{ "call": "invoices/send-reminder" }]
      }
    },
    "manager": {
      "…": "what \"default\" has, and:",
      "toolbar": [{ "name": "invoices-export" }],
      "on": { "…": "…", "toolbar-action": [{ "call": "invoices/export" }] }
    }
  }
}
```

**A table cell: five files at most.** `index.ts` is the piece — what the
list imports; the others are what it is made of. The hook is there
because the cell has logic, the CSS because it has a style.

```ts
// pages/invoices/table/cells/amount/index.ts
import { defineTableCell } from "@wirework/antd-widgets";
import { AmountCell } from "./amount-cell";

export default defineTableCell({
  name: "invoices-amount",
  description: "An amount with its currency, marked when the invoice is overdue",
  component: AmountCell,
});
```

```tsx
// pages/invoices/table/cells/amount/amount-cell.tsx — render only
import type { TableCellProps } from "@wirework/antd-widgets";
import "./amount-cell.css";
import { useAmountCell } from "./use-amount-cell";

export function AmountCell({ text, row }: TableCellProps) {
  const { amount, overdue } = useAmountCell(text, row);
  return (
    <span className="invoices-amount" data-overdue={overdue}>
      {amount}
    </span>
  );
}
```

```ts
// pages/invoices/table/cells/amount/use-amount-cell.ts — the logic
import type { TableCellProps } from "@wirework/antd-widgets";

const money = (amount: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(amount);

export function useAmountCell(text: string, row: TableCellProps["row"]) {
  const currency = typeof row["currency"] === "string" ? row["currency"] : "EUR";
  return {
    amount: text === "" ? "" : money(Number(text), currency),
    overdue: row["status"] === "Overdue",
  };
}
```

```css
/* pages/invoices/table/cells/amount/amount-cell.css — every selector starts with the piece's name */
.invoices-amount[data-overdue="true"] {
  color: var(--ww-color-problem);
  font-weight: 600;
}
```

```tsx
// pages/invoices/table/cells/amount/amount-cell.test.tsx — the sort's conformance helper, given this piece's rows
import { describeTableCell } from "@wirework/antd-widgets/testing";
import amount from ".";

describeTableCell(amount, [
  { text: "120", row: { currency: "EUR", status: "Paid" }, shows: "€120.00", facts: { "data-overdue": "false" } },
  { text: "120", row: { currency: "EUR", status: "Overdue" }, shows: "€120.00", facts: { "data-overdue": "true" } },
  { text: "", row: {}, shows: "" },
]);
```

**A row action, a menu filter, a toolbar item.** The same files, the
helper of their point. Each does the one thing its point allows.

```tsx
// pages/invoices/table/row-actions/remind/remind-action.tsx — it tells the page; the page's reaction decides
import { MailOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { TableRowActionProps } from "@wirework/antd-widgets";

export function RemindAction({ act }: TableRowActionProps) {
  return <Button type="text" size="small" icon={<MailOutlined />} onClick={() => act()} aria-label="Remind" />;
}
```

```ts
// pages/invoices/table/row-actions/remind/index.ts
import { defineTableRowAction } from "@wirework/antd-widgets";
import { RemindAction } from "./remind-action";

export default defineTableRowAction({
  name: "invoices-remind",
  description: "A button on a row: ask for a reminder of that invoice",
  component: RemindAction,
});
```

```tsx
// pages/invoices/table/menu-filters/overdue/overdue-filter.tsx — it changes ONE property's choice
import { Switch } from "antd";
import type { MenuFilterProps } from "@wirework/ag-grid";
import { useOverdueFilter } from "./use-overdue-filter";

export function OverdueFilter(props: MenuFilterProps) {
  const { on, toggle } = useOverdueFilter(props);
  return (
    <label className="invoices-overdue" data-on={on}>
      <Switch size="small" checked={on} aria-label="Overdue" onChange={toggle} />
      <span>Overdue</span>
    </label>
  );
}
```

```ts
// pages/invoices/table/menu-filters/overdue/use-overdue-filter.ts
import type { MenuFilterProps } from "@wirework/ag-grid";

export function useOverdueFilter({ choice, choose }: MenuFilterProps) {
  const chosen = choice.filterIn["status"] ?? [];
  return {
    on: chosen.length === 1 && chosen[0] === "Overdue",
    toggle: (on: boolean) => choose("status", { kind: "values", values: on ? ["Overdue"] : [] }),
  };
}
```

```ts
// pages/invoices/table/menu-filters/overdue/index.ts — the point is the grid table's, so is the helper
import { defineTableMenuFilter } from "@wirework/ag-grid";
import { OverdueFilter } from "./overdue-filter";

export default defineTableMenuFilter({
  name: "invoices-overdue",
  description: "A switch: only the invoices whose status is Overdue",
  component: OverdueFilter,
});
```

```tsx
// pages/invoices/templates/manager/table/toolbar-items/export/export-item.tsx — the template "manager" alone shows it
import { DownloadOutlined } from "@ant-design/icons";
import { Button } from "antd";
import type { TableToolbarItemProps } from "@wirework/antd-widgets";

export function ExportItem({ loading, act }: TableToolbarItemProps) {
  return (
    <Button type="text" size="small" icon={<DownloadOutlined />} disabled={loading} onClick={() => act()}>
      Export
    </Button>
  );
}
```

Its `index.ts` is `defineTableToolbarItem({ name: "invoices-export", … })`.
It says "export" and nothing else: the table emits `toolbar-action`, and
the widget template's reaction calls `invoices/export` — the action in
`templates/manager/actions/export.ts`. (`act` on a toolbar item is the
library change this record asks for.)

**An action.** One file and its test. It is given the services it
`uses` and nothing more.

```ts
// pages/invoices/actions/send-reminder.ts
import { z } from "zod";
import { defineAction } from "@app/services";

/** What the row action "invoices-remind" says when it is used. */
const asked = z.object({ name: z.literal("invoices-remind"), key: z.string().min(1) });

export default defineAction({
  name: "invoices/send-reminder",
  description: "Ask the server to remind the customer of the invoice the Remind row action was used on",
  params: z.object({}),
  uses: ["invoices"],
  handler:
    ({ invoices }) =>
    async ({ event, signal }) => {
      // Every row action of a table reaches the same reactions: another one's event is not this action's.
      const remind = asked.safeParse(event.payload);
      if (remind.success) await invoices.remind(remind.data.key, signal);
    },
});
```

**A look, and the page's own style.**

```ts
// pages/invoices/looks/contrast/index.ts
import { defineLook } from "@wirework/engine";
import "./contrast.css";

export default defineLook({
  name: "invoices-contrast",
  description: "Stronger lines around the table, for the managers' wall screen",
});
```

```css
/* pages/invoices/looks/contrast/contrast.css — the template "manager" asks for it: "look": "invoices-contrast" */
.ww-page[data-look="invoices-contrast"] .ww-table {
  border: 2px solid var(--ww-color-text);
}
```

```css
/* pages/invoices/page.css — every template of the page */
.ww-page[data-page="invoices"] .ww-table {
  border-top: 2px solid var(--ww-color-action);
}
```

**The page's code.** `page.ts` is ADR-0023's: what a visit's store
starts with. It registers nothing.

```ts
// pages/invoices/page.ts — a plain object; the host types it where it reads it
export default {
  initialState: () => ({ invoices: { data: [], loading: false } }),
};
```

**The list — the page's one file that registers.**

```ts
// pages/invoices/pieces.ts — imports and one list; no logic
import { definePieces, only } from "@wirework/engine";
import "./page.css";
import sendReminder from "./actions/send-reminder";
import contrast from "./looks/contrast";
import amount from "./table/cells/amount";
import overdue from "./table/menu-filters/overdue";
import remind from "./table/row-actions/remind";
import exportInvoices from "./templates/manager/actions/export";
import exportItem from "./templates/manager/table/toolbar-items/export";

export default definePieces({
  page: "invoices",
  // The page's own. Sorted; the order means nothing.
  pieces: [contrast, only("manager", exportInvoices), sendReminder],
  // What the page adds to a widget, under that widget.
  extends: {
    table: [amount, overdue, remind, only("manager", exportItem)],
  },
});
```

The list has the folders' shape: what is in `table/` is under
`extends.table`, so a reviewer reads at a glance what a page adds to the
tables and what it has of its own. `only("manager", …)` marks a piece of
one template; its folder is under `templates/manager/`. The check holds
that the list and the folders agree.

### The common registration

Registration is a chain of small files. Each says one thing, and only the
first two change when a page gets a piece:

| File                             | Written                               | It says                                                              |
| -------------------------------- | ------------------------------------- | -------------------------------------------------------------------- |
| a piece's `index.ts`             | by the scaffold, filled by the author | the piece: its name, description and component. It registers nothing |
| `pages/<page>/pieces.ts`         | by the scaffold, a line a piece       | this page's pieces ("A page, whole")                                 |
| `common/pieces.ts`               | by the scaffold, a line a piece       | everybody's pieces                                                   |
| `common/names.json`              | by the scaffolds                      | the namespaces, the retired and the legacy names                     |
| `pages/index.ts`                 | once                                  | every page there is — a glob, no page named                          |
| `services.ts`                    | by its owner, a line a service        | what an action may be given                                          |
| `host/boot.ts`                   | once                                  | the registries, the library's own, every list; then it seals         |
| the library's `extension-points` | by the library                        | the points a piece may be made for                                   |

```ts
// common/pieces.ts — everybody's pieces: imports and one list; no logic
import { definePieces } from "@wirework/engine";
import invoiceIcon from "./menu/icons/invoice";
import isPast from "./predicates/is-past";
import copy from "./table/cells/copy";
import refresh from "./table/toolbar-items/refresh";

export default definePieces({
  common: true,
  pieces: [isPast],
  extends: {
    menu: [invoiceIcon],
    table: [copy, refresh],
  },
});
```

```ts
// common/table/toolbar-items/refresh/index.ts — the application's own Reload in the standard one's place
import { defineTableToolbarItem } from "@wirework/antd-widgets";
import { RefreshItem } from "./refresh-item";

export default defineTableToolbarItem({
  name: "common-refresh",
  replaces: "refresh",
  description: "Reload, with the application's own icon",
  component: RefreshItem,
});
```

```json
// common/names.json — `common` and every page's id are namespaces already; these are the others
{
  "namespaces": ["billing"],
  "retired": [],
  "legacy": []
}
```

```ts
// pages/index.ts — a folder is a page; nothing here names one
import type { PieceList } from "@wirework/engine";

/** Every page's list of pieces. */
export const pagePieces: readonly PieceList[] = Object.values(
  import.meta.glob<PieceList>("./*/pieces.ts", { eager: true, import: "default" }),
);

// The pages' four JSON files and their page.ts are globbed here the same way, as they are today (ADR-0011).
```

```ts
// services.ts — what an action may be given: one reviewed line a service
import { actionsOf } from "@wirework/engine";
import { createInvoicesApi, type InvoicesApi } from "./api/invoices-api";

export interface Services {
  invoices: InvoicesApi;
}

export const createServices = (): Services => ({ invoices: createInvoicesApi() });

/** `defineAction` for this application: `uses` is typed as these names, the handler is given exactly those. */
export const defineAction = actionsOf<Services>();
```

```ts
// host/boot.ts — written once. A new page, piece or extension point adds no line here.
import { AG_GRID_TABLE_TYPE, gridTableContract, loadAgGridTable } from "@wirework/ag-grid";
import { createAntdWidgets } from "@wirework/antd-widgets";
import { collectPieces, createContracts, createRegistry, registerPieces /* … */ } from "@wirework/engine";
import { flexRowsEngine } from "@wirework/engine-flex-rows";
import { implementContract } from "@wirework/react";
import { createTableViewActions, fetchTransport } from "@wirework/table-view";
import { standardContracts } from "@wirework/widget-contracts";
import names from "@app/common/names.json";
import common from "@app/common/pieces";
import { appMigrations } from "../migrations";
import { pagePieces } from "../pages";
import { createServices } from "../services";

export function boot() {
  const contracts = createContracts();
  const registries = {
    contracts,
    registry: createRegistry({ contracts }),
    layoutEngines: createLayoutEngines(),
    actions: createActions(),
    predicates: createPredicates(),
    appearances: createAppearances(),
    migrations: createMigrations(),
  };

  // 1 · The application's pieces: everybody's, then every page's.
  //     RegistrationError: a name twice, a retired name, a reserved prefix, a piece in the wrong list.
  const pieces = collectPieces([common, ...pagePieces], { services: createServices(), layout: 1, names });

  // 2 · The library's own. A widget's factory takes the pieces and reads the points it accepts.
  for (const contract of [...standardContracts, gridTableContract]) contracts.register(contract);
  for (const widget of createAntdWidgets({ pieces })) registries.registry.register(widget);
  registries.registry.register(
    implementContract(gridTableContract, { type: AG_GRID_TABLE_TYPE, load: loadAgGridTable({ pieces }) }),
  );
  registries.layoutEngines.register(flexRowsEngine);
  for (const action of createTableViewActions({ transport: fetchTransport })) registries.actions.register(action);
  for (const step of appMigrations) registries.migrations.register(step);

  // 3 · The pieces the engine has registries for: widgets with their contracts, actions (each given
  //     the services it `uses`), predicates, appearances — and looks, once they are built.
  registerPieces(registries, pieces);

  // 4 · Nothing registers after this.
  for (const registry of Object.values(registries)) registry.seal();

  return { registries, pieces };
}
```

What the pieces are made FOR is the library's, declared as data:

```ts
// @wirework/widget-contracts — extension-points.ts
export const TABLE_CELLS = defineExtensionPoint({
  id: "table/cells",
  description: "What a table shows in a cell no standard cell kind can",
  acceptedBy: ["table", "infinite-table", "descriptions"],
  standard: [],
});

export const TABLE_TOOLBAR_ITEMS = defineExtensionPoint({
  id: "table/toolbar-items",
  description: "A tool in the bar above a table",
  acceptedBy: ["table", "infinite-table"],
  standard: ["reset-filters", "refresh"],
});

// Not built — the marker, in the tables' settings, where a name of the point is written:
//   cell: z.object({ kind: z.literal("custom"), name: extensionName(TABLE_CELLS) })
//   toolbar: z.array(z.object({ name: extensionName(TABLE_TOOLBAR_ITEMS), params: … }))
```

```ts
// @wirework/ag-grid — its contract takes the infinite table's settings, and with them the points they mark
export const TABLE_MENU_FILTERS = defineExtensionPoint({
  id: "table/menu-filters",
  description: "A filter in the grid table's Filters menu",
  acceptedBy: ["grid-table"],
  standard: ["values", "text", "dates"],
});
```

- **Pages are found, pieces are listed.** `pages` is a glob over
  `pages/*/pieces.ts` — a folder is a page, as the page folders already
  are (`pages/index.ts`) — so a new page edits no shared file.
  `common/pieces.ts` and a page's `pieces.ts` are written by hand: what a
  page registers is a list a reviewer reads.
- **A list says whose it is**: `page: "invoices"` — its folder's name —
  or `common: true`. Nothing else in the application registers a piece.
- A piece is `{ sort, name, description, value }`; an extension's sort
  is its point (`table/cells`). The engine owns the sorts it has
  registries for — a widget (its contract and its definition together),
  an action, a predicate, an appearance, a look — and `registerPieces`
  registers those. Extensions are not registered anywhere else: the
  factory of a widget that accepts a point takes them from the pieces,
  so a new point adds no line to `boot.ts`.
- `layout: 1` is the version of THIS record's layout the application
  follows, said once. A change to the layout is a new number, a codemod
  and a note (below).
- **An action is given only the services it `uses`.** `services.ts` has
  one line, `export const defineAction = actionsOf<Services>()`, which
  types `uses` and the handler's first argument.
- `collectPieces` returns the pieces by sort and `scopeOf(sort, name)`.
  The registries stay global and sealed at boot; the scope is beside
  them.

### Scope, and who holds it

**Scope is a rule for whoever WRITES a page — an agent, a person, the
builder. It is not a wall at run time and not a permission.**

| Who                                 | Holds                                                                                                                                                                                                                |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Boot validation and resolution**  | A widget (`cell.widget`), an action (`call`) or a predicate (`when`) used on a page that is not its own is reported exactly as an unknown one is today — in the shared pages, a role's and a person's own view alike |
| **Boot validation, for extensions** | An extension is checked where its name is WRITTEN in the page's JSON — wherever a schema marks a name of its point: unknown, another page's, or written for a widget that does not accept the point, is an error     |
| **The builder**                     | Offers the common pieces and the page's own: widgets in the palette, actions in the reaction form, a widget's extensions in that widget's settings                                                                   |
| **`pieces:check`**                  | A template's scope, below, and everything about the folders                                                                                                                                                          |

- A page no `pieces.ts` names — the builder's own page, a page of an
  application kept in storage (ADR-0028) — uses the common pieces.
- **What scope does not reach.** A name that arrives while the page runs
  — columns a server describes, a setting a person changed in their own
  view — is resolved from the table's one map, as today, with today's
  warning for an unknown one.
- **A template's scope is a rule of the SOURCE only.** `pieces:check`
  reads the page's folder: a piece marked `only("manager", …)` may be
  named only by what a page template called `manager` shows — the
  base's or a role's. Nothing holds it at boot or at run time: a person's
  edited copy of `manager` has another name, a person may choose any
  widget template of a model, and an administrator may rename a template
  in the builder. It keeps a template's things together and out of the
  other templates; it protects nothing.
- This is ADR-0005's `scope`, for every sort instead of for actions.

### Names

- **Every name starts with a namespace**: `invoices/send-reminder` for an
  action or a predicate, `invoices-amount` for every other sort — each
  sort keeps the grammar it has (`names.ts`); nothing in the library's
  grammar changes.
- The namespace says who the piece was made for: a page, or a business
  thing several pages serve (`runs/retry`). `common` for what was made
  for everybody. It is a prefix, not the scope.
- **Namespaces are DECLARED**, so a prefix can be checked: every page's
  id is one, and `common/names.json` lists the others. The check matches
  a name against them, the longest first; a scaffold takes the page from
  the name it is given.
- **A name is never changed and never used twice.** Widening moves the
  folder and keeps the name — `invoices-amount` in `common/` is right. A
  piece that is removed leaves its name in `names.json`'s `retired`
  list, so nothing new can take it and old data cannot bind to a
  stranger.
- Reserved prefixes are the library's (`antd`, `ag-grid`, `table-view`,
  `ww`); names older than this rule (`copy`, `run-status`,
  `reset-counter`) are `legacy` in the same file. `names.json` is one
  name a line and is written by the scaffolds, not by hand.
- A model path stays ADR-0011's: `widgets.<page>.<name>`.

### Styles

| For                        | File                         | Every selector of every rule starts with | Applied because                           |
| -------------------------- | ---------------------------- | ---------------------------------------- | ----------------------------------------- |
| The whole application      | `theme.ts`                   | — (tokens)                               | the host's `ConfigProvider` and `--ww-*`  |
| One piece                  | `<piece>/<name>.css`         | `.<the piece's name>`                    | the component imports it                  |
| Every template of one page | `pages/<page>/page.css`      | `.ww-page[data-page="<page>"]`           | `pieces.ts` imports it                    |
| A template that asks       | `pages/<page>/looks/<look>/` | `.ww-page[data-look="<name>"]`           | the page template says `"look": "<name>"` |

- **A template is styled because it SAYS so, not because of its name.**
  `look` is a page template's own key beside `engine`; the page's root
  says it as `data-look`. A person's copy and a role's template built
  from it keep the look, which a selector on the template's name
  (`data-view`) would lose. One look a template.
- The library carries `look`: a layout engine's schema drops keys it
  does not know, so the save path keeps `look` around every engine's
  `applyChange` — one test over the five engines. An unknown look is a
  warning, never a reason to ignore somebody's view.
- **Look only**: colours, type weight, borders, padding inside a piece —
  an ALLOW-list of properties stylelint holds, with no `position`, no
  `display`, no `content`, no `url()`, no `@import`, no `!important`.
  Where a cell sits and how big it is belong to the layout, where a
  view, a role and the builder can see them.
- A value is a token from `theme.ts`. A token that is missing is the
  theme owner's to add.
- **Density is not CSS.** A table's row height and type size are its
  settings and the theme's: the row window counts on them.
- **What opens outside the page is the theme's.** A menu, a tip and a
  dialog are drawn outside `.ww-page`; `page.css` and a look do not
  reach them.

### Where does it go

| The page needs                                           | Do                                                                        |
| -------------------------------------------------------- | ------------------------------------------------------------------------- |
| Another column, order, title, default, bar filter        | JSON: the widget template                                                 |
| Something to happen on a click or on load                | JSON: a reaction (`set`, or `call` of an action that exists)              |
| A button that does something                             | JSON: a `button` widget and a reaction                                    |
| A widget shown under a condition                         | JSON: `when` with a predicate that exists                                 |
| What the catalog lists                                   | Use it. The catalog (ADR-0014) is read BEFORE a piece is made             |
| A widget, action or predicate nothing offers             | A piece in `pages/<page>/<sort>/`                                         |
| A table's cell, row action or menu filter nothing offers | An extension in `pages/<page>/table/<sort>/`                              |
| …that only one template shows                            | The same folders under `pages/<page>/templates/<template>/`               |
| The page to look different in every template             | `page.css`                                                                |
| One template to look different                           | A look, and `"look"` in that template                                     |
| A piece ANOTHER page has                                 | Widen it (below). Never copy it, never import it                          |
| A server call no service makes                           | The piece, and the service's new method in a commit of its own (below)    |
| A token, a table setting, a sort that does not exist     | Hand over: say what is missing in the pull request. Do not work around it |

### What an agent does

1. Read the page's scenario (`e2e/features/pages/<page>.feature`). A
   tester wrote it before the work began; it is what "done" means.
2. `pnpm new:page <page>` for a new page: the folder with the four JSON
   files, `page.ts` and `pieces.ts`. Nothing shared is edited.
3. Read the catalog. Write the page's JSON from what exists.
4. For each thing nothing provides: `pnpm new:piece <folder> <name>` —
   `pnpm new:piece table/cells invoices-amount` — with
   `--template <template>` for one template's. It writes the piece's
   files with a failing test and its line in `pieces.ts`, under its
   widget when it is an extension.
5. Fill the component, the hook if there is logic, the test.
6. `pnpm pieces:check`, `pnpm pages:check`, `pnpm typecheck`,
   `pnpm lint`, the application's unit tests, the page's scenario. Done is
   all of them green and nothing changed outside the page's folder —
   except as the two cases below.

Two things an agent may propose outside its page, each as a commit of
its own that its owner reviews:

- **A service's new method**: the method in `api/`, its fake, the line in
  `services.ts`. The rest of the work builds on it.
- **Widening**: `pnpm move:piece <name> common` (or out of a template).

The rules, and what holds each:

| #   | Rule                                                                                    | Held by                  |
| --- | --------------------------------------------------------------------------------------- | ------------------------ |
| 1   | JSON before code: a piece is made only when "Where does it go" says so                  | review                   |
| 2   | One piece: one folder, one name, one default export, listed once                        | `pieces:check`           |
| 3   | No import outside the allow-list                                                        | ESLint                   |
| 4   | No name is renamed, reused or removed                                                   | `collectPieces`, review  |
| 5   | Nothing outside the page's folder, but for the two proposals                            | CODEOWNERS               |
| 6   | An action declares `params` and `uses`; a missing thing fails loudly, it is not skipped | `pieces:check`, review   |
| 7   | A component shows text; a link is the library's `link` cell, never an `href` from a row | ESLint, review           |
| 8   | CSS keeps its first selector, the tokens and the allowed properties                     | stylelint                |
| 9   | No dependency is added; no lint rule is switched off in a file                          | review, `noInlineConfig` |
| 10  | A piece's test pins what its sort must (below)                                          | `pieces:check`           |

### What a test pins

Each sort's package ships a small conformance helper the skeleton's test
calls; `pieces:check` refuses a test that does not call it.

| Sort               | The test gives                            | And asserts                                                            |
| ------------------ | ----------------------------------------- | ---------------------------------------------------------------------- |
| table cell         | rows: a usual one, an empty value         | the text and the facts (`data-*`, role) shown for each                 |
| table toolbar item | `loading`, `filtered`                     | what it calls: `refresh`, `resetFilters`, `act` with which detail      |
| table row action   | a row                                     | `act`'s detail; what it shows for the row's state                      |
| table menu filter  | a choice                                  | that the choice is shown; that a pick calls `choose` with exactly this |
| widget             | a view model and a store                  | the contract's own conformance set (as the standard widgets run)       |
| action             | a store before, fake services, an event   | the service called with which arguments; the store after; a refusal    |
| predicate          | values                                    | yes and no, and no change to anything                                  |
| look               | a story of the page template that asks it | `data-look`, and one styled value                                      |

The application has a `test` script, run by `pnpm test:unit`. A page's
scenario uses the steps there are; a new step is a tester's to approve.

### The check

`pnpm pieces:check`, part of `pnpm check`, in sentences that say what to
do:

- a piece folder `pieces.ts` does not list, or lists twice; a list not
  sorted; a `pieces.ts` whose `page` is not its folder's name;
- a piece whose folder is not its sort's, or whose files are not its
  sort's; an extension outside its widget's folder, or listed outside
  `extends.<widget>`; a group no widget declared;
- a name that is reserved, retired, used twice, or has no namespace;
- a piece under `templates/<template>/` not marked `only`, or named by
  what another template shows;
- a piece with no description, or a test that pins nothing;
- a page with no scenario;
- a report, not a failure: which page uses what; a piece nobody uses; a
  common piece one page uses.

The tool itself:

- **One tool, the library's.** The scaffolds, the check and the upgrade
  are one published bin, `@wirework/cli`, versioned with the packages:
  `wirework new page|piece`, `wirework move`, `wirework check`,
  `wirework doctor` (the layout's version, skeletons that drifted,
  codemods waiting). The `pnpm` scripts named in this record are aliases
  of it, so a client's skeletons cannot fall behind the library they are
  for. `wirework mcp` offers the same functions as tools an agent calls
  (ADR-0030).
- **Every refusal has a stable code** (`WW-P012`). The code is what a
  playbook, an agent and a search may rely on; the sentence may be made
  clearer.
- `wirework check --json` is the report of which sorts and points an
  application uses — what a client may send back, with nothing
  collected.

The tool is tested by a fixture application — one folder a refusal, with
the code expected — and by a job that scaffolds every sort and runs the
checks on the result.

### Widening, and removing

- **A second template needs a template's piece**: `move:piece` takes it
  up to the page.
- **A second page needs a page's piece**: validation says so — "the page
  `orders` names the cell `invoices-amount`, which is the page
  `invoices`'s". `move:piece` takes it to `common/`, in a pull request of
  its own. No page's JSON and nobody's saved view changes.
- **Removing a page** deletes its folder. Its pieces' names go to
  `retired`.
- **Removing a piece** stored data may name is ADR-0017's: deprecated,
  then a step. `pieces:check` sees the source, not a database; before a
  release the check is run over the stored pages too.

### From request to production

"The invoices page needs an Overdue switch in the filters menu, the
amount in red when overdue, and a Remind button on every row."

| Step | Who                 | What                                                                                                                                                             |
| ---- | ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | requester, tester   | The scenario in `e2e/features/pages/invoices.feature`                                                                                                            |
| 2    | agent               | The catalog; then `invoices-amount` (cell), `invoices-overdue` (menu filter), `invoices-remind` (row action), `invoices/send-reminder` (action); the page's JSON |
| 3    | agent → API's owner | `invoices.remind` does not exist: the method and its fake as a commit of their own. If the server has no such call, that is said here and the action waits       |
| 4    | agent               | Every check green                                                                                                                                                |
| 5    | reviewer            | `pieces.ts` (what is registered), the page's JSON, the commits outside the page                                                                                  |
| 6    | tester              | The scenario on a preview                                                                                                                                        |
| 7    | release             | The client's own; undoing it is reverting the pull request, while no stored view names the new pieces                                                            |

What is measured, from the first request: the share done in JSON alone,
the share that needed a hand-over, checks green at the first try, review
minutes, defects found after release.

### Security

An agent's code runs as every user of the client. Most rules above catch
MISTAKES; a wrong or misled agent is stopped by the few that are controls.

- **Controls.** The pull request, with CODEOWNERS over everything
  outside `pages/` — the tooling too (`eslint.config.js`, the stylelint
  configuration, `scripts/`, `package.json`, the lockfile, CI, the
  playbook). The services an action `uses`, one reviewed line. The
  host's content security policy (`connect-src`, `img-src`): a component
  that reaches the network by any spelling still goes nowhere. CI runs
  the agent's tests with no secret and no network. The scaffolds check a
  name against the grammar before they write a path.
- **Not controls.** Lint and stylelint: they stop the honest error.
  Scope: every piece's code is in the bundle and runs at boot, the
  server decides what a person may do, and neither finding 1 nor finding
  2 of ADR-0019 is closed by it — only a client piece's reach into other
  pages is removed.
- **Still open, from ADR-0019**, and wider with an agent writing: an
  action is handed the whole store, the protected roots included
  (finding 7); `table-view/load` takes any address from JSON (finding 3);
  the address check (finding 4). They come before an agent's work
  reaches a client.
- **What an agent reads is data.** A catalog's descriptions are written
  by pieces' authors, agents included: capped in length, plain text, and
  never instructions.

### The reference, and packages

The playground is in this layout, so the example an agent copies is the
tested one — no scenario changed for it, and no name. One rule places
each thing: a piece is a page's only when no other page's JSON and no
scenario of another page names it.

```
apps/playground/src/
  host/        boot.ts  router.tsx  routes.ts  app-state.ts  session-loader.ts  grid-table.ts
  services.ts  migrations.ts  api/
  common/
    pieces.ts  names.json
    actions/       archive-set-favorite  log-event  nav-follow  nav-go  reset-counter
    predicates/    runs-retryable  user-has-role
    appearances/   drop/
    widgets/       status-badge/        contract.ts  status-badge.tsx  use-status-badge.ts  index.ts
    table/
      cells/           copy/  run-status/
      toolbar-items/   refresh/         replaces the standard "refresh" on the grid table
      menu-filters/    text/            replaces the standard "text"
  pages/
    index.ts
    ag-grid/       table/toolbar-items/top/  table/row-actions/mark/  table/menu-filters/failed-only/
    editor/        widgets/code-editor/                    the lazy widget
    pagination/    actions/   clear-selected-run  filters-sync-suites  runs-delete-selected  runs-open-selected
    run/           actions/   run-load  runs-retry          shared/load-run.ts
    settings/      actions/   settings-reset-all
    flexlayout/  infinite-list/  roles/                    the common pieces alone
```

- Every page has the four JSON files, `page.ts` and `pieces.ts`.
- What the builder's scenarios pick (`status-badge`, `log-event`,
  `reset-counter`, `drop`, `runs/retryable`, `run-status`) and what two
  pages use (`copy`, `archive/set-favorite`) is common. The builder's
  page has no list: it offers the common pieces.
- The demo's names are older than the rule and are `legacy` in
  `names.json`; its namespaces beside the pages' ids are `archive`,
  `filters`, `nav`, `runs` and `user`.
- A page's folder imports `@app/services` — `defineAction`, `definePage`
  and the services' types — and nothing else of the application.
- Not in the reference yet: a piece's own test (the scenarios cover
  them), a template's piece, a look, a menu icon, `theme.ts`. The shell —
  `App.tsx`, `components/`, `hooks/`, the devtools — is ADR-0023's to
  place and stands where it was.

Packages follow reuse, not folders. One client has none of its own. When
a second client needs what the first has, that folder — its pieces and
its `pieces.ts`, which import only the aliases and the library — becomes
a workspace package both list. A package a page or a package a sort is
declined below.

### What changes in the library

Built ("What is built" says where): the pieces and the points as data,
the lists, `collectPieces` and `registerPieces`, the helpers of every
sort but a look, and factories that take `{ pieces }`.

Still to change:

- `@wirework/engine`: `defineLook` and a registry of looks; validation
  and resolution take the scopes and walk the schemas for marked names.
- `@wirework/schema`: `look` beside `engine` in a page template;
  `extensionName(point)`, the marker of a name in a schema.
- `@wirework/widget-contracts`, `@wirework/ag-grid`: the settings that
  hold a point's name marked. `@wirework/table-view`: its `columns`
  argument marked.
- `@wirework/react`: `data-look`; `look` kept through a save.
- `@wirework/antd-widgets`, `@wirework/ag-grid`: the conformance
  helpers; a toolbar item's `act` and the tables' `toolbar-action`
  event.
- `@wirework/builder`: offers by page; a template's "Look".
- `@wirework/cli`, new: the scaffolds, the check, `doctor`.
- ADR-0014's catalog gains extension points and looks. ADR-0017's
  "Package versions" gains a sixth surface, the SOURCE LAYOUT — the
  folders, the shape of `pieces.ts`, the helpers' names, the check's
  codes: never changed in a patch, added to in a minor, changed in a
  major with a codemod.

### Phases

0. **A baseline.** Five fixed requests, each with a tester's scenario the
   agent does not see, run on today's structure. The numbers under "From
   request to production" start here.
1. **The library**: pieces, the points declared, the common registration
   (built); the points' names marked, scope in validation and the
   builder, extensions checked at boot, `look`, the toolbar's `act`.
2. **The reference**: the playground in this layout (built);
   `@wirework/cli` (the scaffolds, the check, `doctor`), ESLint's
   allow-list, stylelint, CODEOWNERS, the application's `test` script
   and a test a piece.
3. **For the agent**: ADR-0014's door and catalog with this record's
   tree, tables and rules as the playbook; the five requests again, as a
   gate rerun whenever the playbook, a skeleton or the model changes.

### Not built, and not in this record

- **Scope held by anything.** `collectPieces` knows every piece's scope
  (`scopeOf`) and nothing asks it yet: boot validation, resolution and
  the builder treat a page's piece as everybody's, and the tables read
  one map — a page's cell works on another page.
- A name of an extension checked at boot (`extensionName`), and a name
  written for a widget that does not accept its point.
- Looks, `page.css`'s lint, the property allow-list, `theme.ts`.
- A toolbar item's `act`.
- The scaffolds, `pieces:check`, the check's codes, `doctor`; ESLint's
  allow-list of imports; the conformance helpers and a test a piece.
- The catalog's extension points (ADR-0014 is not built).
- **A page's pieces loaded with its route.** Phase 1 imports every
  `pieces.ts` at boot, and the bundle check says what that costs. Page
  scope is what makes the later step possible — only that page may name
  them — but it needs actions that load late and the saved-views door
  moved to a page's opening (ADR-0023's first and sixth needs).
- Scope held where a name arrives at run time.
- A page's mark on what opens outside it.
- A point declared by a client's own widget.
- **A stability label on every export** (`@experimental` / `@stable`,
  shown in the catalog). Experimental at first: the points, `look`, a
  template's scope, `actionsOf`.
- **A new sort or a new point is a record of its own**, and a change to
  the layout ships with a codemod and a migration note.
- `create-wirework-app` — when a second client starts; until then the
  playground is the template.
- Areas (ADR-0023): a folder of pages with a list between `common` and
  the page.

### For the owner to decide

1. **A template's pieces.** Kept as a rule of the source (proposed: a
   template's own things stay together) — or dropped, as every reviewer advised: it
   is one more folder tree and protects nothing. The look stays either
   way.
2. **Names**: a prefix in each sort's own grammar, with namespaces
   declared (proposed), or one grammar with a slash for every sort — a
   change to stored names' rules, and an appearance's name is a CSS
   identifier.
3. **The list**: extensions under their widget, `extends.table`
   (proposed: the registration reads as the folders do) — or
   one flat list, each piece saying its own point, and the check
   printing the grouped view. The maintainer's review advised flat: a
   key is a second place to be wrong.
4. **An agent may propose a service's method and a widening** as commits
   of their own (proposed), or stops and asks.
5. **A toolbar item's `act`** — without it "a toolbar widget" can only
   reload.
6. **ADR-0019's findings 3, 4 and 7 first** (proposed).
7. **The tooling as a published `@wirework/cli`** (proposed) or scripts
   in each client's repository.
8. **This record against ADR-0023**: accepted, it replaces that record's
   answers for actions, widgets and styles and its refusal of the page as
   a slice; `host/`, `devtools/`, `page.ts`, the navigation and areas
   stand, and its replaced sections are rewritten to say so.

## 4. Options weighed

### Where a page's own code lives

| Option                                              | Verdict                                                                                                                                                                                                                                                     |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. By sort, application-wide (ADR-0023 Structure 1) | The least to explain to a person. An agent adding one page edits five shared folders and one shared list, and nothing says what a page may use.                                                                                                             |
| B. With the page, by convention (Structure 2)       | Declined in ADR-0023: the folder said "of this page" while validation and the palette said "of the application".                                                                                                                                            |
| C. With the page, known to the checks (chosen)      | B with that objection answered. Its second objection stands — what pages share only grows, and copying is cheaper than widening. `move:piece`, the usage report and a name that survives the move are the answer; `common/`'s share is the number to watch. |
| D. A package a page                                 | A `package.json`, a build and a version for a folder of JSON and three files.                                                                                                                                                                               |
| E. A package a sort (`client-cells`, …)             | One request touches five packages, and "what does this page use" has no folder.                                                                                                                                                                             |
| F. Registered when the page opens                   | ADR-0018 declined it for widgets: a saved view names types the door must know at boot. It is where "loaded with its route" leads, and needs that door moved first.                                                                                          |

### How strong scope is

- **A wall at run time** (a table refusing another page's cell as it
  renders): the tables' maps are flat and a server may name a cell; a
  wall there is a second resolution path for what is, honestly, an
  authoring rule.
- **Folders and a lint, the engine knowing nothing**: then the builder
  offers everything everywhere, and boot cannot say "another page's".
- **A list of pages a piece** (ADR-0005's `{ pages: [] }`): a third state
  between a page and everybody, to keep in step by hand. Areas give the
  middle a name when it is needed.

### Where a widget's extensions are filed

- **Beside everything else** (`cells/`, `toolbar-items/` next to
  `actions/`): nothing says a cell is the table's; ten sibling folders;
  every widget that learns to be extended adds siblings to every page.
- **Under the widget they extend** (chosen: `table/cells/`): the folder,
  the helper's name and the list say whose they are, and a second
  extendable widget is one more group, not four more siblings.
- **Inside `widgets/table/`**: it would put what EXTENDS the library's
  table where a page keeps widgets of its OWN.
- **Grouped by the package that implements the widget** (`antd/`,
  `ag-grid/`): a cell is drawn by three tables of two packages. The
  group is the contract's, as the point is.
- **Names found by code a widget supplies** (a function over its
  settings): a second description of what the settings' schema already
  says, and it would make the tables' package know another package's
  action. A marker in the schema is data the builder and the catalog
  read too — as editors' contribution points are data.
- **One reader a group in `boot.ts`**: the host would grow with every
  point. The factory that accepts a point takes the pieces.

### How pieces are listed

- **The page's own in one list, extensions under their widget** (chosen)
  against a key a sort: a piece already says its sort; a key a sort is a
  second place to be wrong. The one grouping kept is the one the folders
  have.
- **A glob for pieces too**: nothing to forget — and nothing for a
  reviewer to read. Pages are found; pieces are listed.
- **Registering inside the piece's file**: order by import, no scope.

### A template's own things

- **By the template's name at run time**: a person's or a role's copy has
  another name and would lose its pieces the moment it is made.
- **Views remember where they came from**: right, and a change to every
  stored view.
- **A stylesheet a template, by its name**: the same loss, hidden in CSS.
  Hence a look the template names.
- **Several looks a template**: two stylesheets nobody wrote together.

### Styles

- **CSS Modules**: hashed names cannot be written by a template or read
  by a test.
- **A utility framework**: ADR-0010 weighed Tailwind twice and declined.
- **Style as widget settings only**: right for what a setting says; "this
  page's headers in the client's colour" is a rule over several widgets.

### Risks accepted

- **More folders than the demo needs.** They are for forty pages and for
  an author that never tires of folders and errs in a shared file.
- **A name may carry a page long gone.** It is an identifier; the other
  way is a migration for every widening.
- **Scope will be taken for security.** The record says once, under
  Security, that it is not.
- **`page.css` is a door to a layout nobody can see.** The property
  allow-list keeps it to look.
