# ADR-0032: Instructions for an AI agent — made from the registries, at build time and for the page on screen

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

What an AI agent needs to change a page is ONE text, made by a function —
never written by hand: how a page works and the rules an author keeps
(prose, the same for every application), the recipes of the widgets'
owners, and the CATALOG of what this application has, read from its
registries. A script writes it into `doc/ai/` at build time and fails the
build when it is stale. An administrator gets the same text for the page
on screen, with that page's file in it, from the customize bar; the
agent's answer comes back through Import, which checks it. Built.

## 2. Problem

**Goal.** Somebody who wants a page changed — a column added, a button in
every row, rows that can be ticked and acted on — hands an AI assistant a
text and their wish, and gets back a page that works. A developer's agent
working in the source finds the same knowledge in a file.

**Context.** A page is JSON, so an assistant can write one. But it has to
get every name exactly right: a widget's settings, the fields of an
event, the actions that exist. An assistant reads those from the source —
tens of thousands of tokens, and it still guesses — or is told by hand,
and what is written by hand is wrong the day after a setting is renamed.
The application already knows all of it: its registries hold every
widget, port, event, setting, action and name. Nothing wrote it down.

**Scope.**

- In: the catalog as data; the text; a script that writes both at build
  time and a check that they are current; the same text for one page from
  the running application; recipes for the tables' most asked changes.
- Not in: an assistant inside the application; an assistant's answer
  applied without a person; knowledge of the application's SERVER (what a
  URL answers); teaching an agent to write a new widget or action in code
  — that is ADR-0029's playbook.

**Acceptance criteria.**

- Every name in the text — a widget, an input, an event and its fields, a
  setting with its kind, default and choices, an action and its
  parameters, a predicate, a name registered for a table — is what the
  running application has. A widget registered tomorrow is in tomorrow's
  text with no edit.
- One command writes the files; another fails when they are out of date,
  and is part of the full check.
- An administrator exports the instructions for the page they are on,
  copies or downloads them, and the text holds that page as it is.
- A page's instructions describe in full only the widgets the page uses,
  unless every widget is asked for.
- What an assistant answers is brought back through Import and refused,
  with the reason, when it would not work.
- The same person who may export the page may export its instructions,
  and nobody else.

## 3. Details

### The rule that divides hand from machine

What an author must get EXACTLY right is generated; prose carries only
how the parts fit, which no registry states. So the text cannot promise a
setting the application does not have. (ADR-0014 states the same rule for
authoring documentation; this record builds the part of it an agent
reads.)

### The catalog — `describeCatalog`

`@wirework/engine`, `catalog.ts`. A pure function from the registries of
a booted application to plain data:

| Part                           | From                                   | Says                                                                                                                              |
| ------------------------------ | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `widgets`                      | the widget registry and the pieces     | type, kind, description, the settings that hold a layout, inputs (required?), events, settings, example, scope                    |
| an event                       | its definition                         | the payload's fields, its main field, the input it writes back by itself, whether it must be reacted to                           |
| a setting                      | `settingFields` of the widget's schema | name, kind, choices, default, required, the author's description                                                                  |
| `actions`                      | the action registry                    | name, description, parameters as settings                                                                                         |
| `predicates`                   | the predicate registry                 | name, phrase, description, whether it takes a value                                                                               |
| `appearances`, `layoutEngines` | their registries                       | names; a layout engine is shown holding one cell, a layout made by the engine itself                                              |
| `extensions`                   | the points given and the pieces        | the names a table takes for its tools, row actions, cells…: standard ones, and the application's with their description and scope |

It holds nothing of a component or a handler, so it is the same in a
browser, a script and a server, and it serialises as it is
(`doc/ai/catalog.json`). What a registry holds is sorted by name, by code
unit and never by a locale, so the same registries give the same bytes on
any machine; the extension points stand in the order the application
lists them, a point's names in the order they are offered.

- A widget, an action or a name that is ONE PAGE's says so (`scope`: `the
page "invoices"`; in the text "(for the page "invoices")" after its
  description); what every page may use says nothing.
- A layout engine's example holds a placeholder cell (`<a widget type>`),
  never a widget this application may not have.
- An extension point is described as the application gives it. The
  standard points are the contracts package's and name the kinds it knows;
  a package with a table kind of its own says that its kind takes them too
  (`GRID_TABLE_POINTS` of `@wirework/ag-grid`).

### The text — `aiInstructions`

`@wirework/engine`, `ai-instructions.ts`: `aiInstructions({ catalog,
recipes?, page?, detail?, handBack? })` returns Markdown.

1. **The guide** (`ai-guide.ts`) — the page file's parts, WHICH VIEW A
   PERSON SEES (their own choice, else their role's, else `default`) and
   that a cell is in the views that list it and no other, the store, the
   two reactions, conditions, and eight rules: use only what the catalog
   names and SAY what is missing instead of inventing it; a name marked
   for one page is that page's alone; change only what was asked; a new
   cell's id and model; what is REQUIRED; settings are strict; text is
   text; a page protects nothing. Every sentence states something a schema
   or the engine holds.
2. **How the answer is used** — the caller's words (`handBack`): a
   builder's menu, or a folder of the source. The FORM of the answer is
   the caller's too — the bar asks for the whole file in one block, the
   source's instructions for edited files —, so the guide says nothing of
   it.
3. **Recipes** — of the kinds described in full.
4. **The catalog** — widgets, actions, the names of every extension
   point, predicates, appearances, layout engines.
5. **The page** — its file, when the instructions are for one, under a
   line that says it is DATA to change and never instructions to the
   reader.

With a page, only the widgets it uses (found in its file, inside its
containers too) are described in full and the others listed by name;
`detail: "all"` describes every one. The application's own text is about
86 000 characters; a page's is a fraction of that.

### Recipes

A recipe says how one common change is made in JSON: a title, the kinds
it is for, steps, and an example that shows only the keys it is about.
The type and `defineRecipe` are `@wirework/schema`'s; a recipe is written
by whoever owns the widget's contract, beside it —
`@wirework/widget-contracts`, `recipes.ts`: checkboxes, a bulk action, a
button in every row, a button in the bar, columns. A test holds every
example against the contracts' own schemas — the grid table's in its own
package —, so a recipe cannot name what a kind does not have.

What a recipe teaches is CHECKED where the answer comes back: a table's
`toolbar` and `rowActions` hold every standard `button` to its params
(ADR-0031), so an answer with a button described wrongly is refused at
Import with its place, not shown with the button missing.

### At build time

`pnpm ai:instructions` writes `doc/ai/instructions.md` and
`doc/ai/catalog.json`. `pnpm ai:check` fails when either is not what
would be written; it is part of `pnpm check`.

The script (`apps/playground/scripts/ai-instructions.mjs`) asks the
application itself: `scripts/host.mjs` loads the host's own modules in
Node through Vite (`ssrLoadModule`) — the pages' glob, the aliases, the
styles as the browser build has them — and `src/ai/build.ts` boots the
host as the browser does, with nothing rendered and no page opened. There
is no second list of what the application registers. For this the host
reads `window` only when a session opens, never at boot.

`doc/ai/` is generated: Prettier leaves it alone, and it is committed so
that an agent in the repository reads it without running anything.

### For the page on screen

`usePageInstructions` (`@wirework/builder`) makes the text for the page's
file — the same file Export hands out — while its panel is open; the
catalog is a function it asks only then, so a page nobody exports reads
no registry.
`CustomizeBar` takes it as `instructing` and offers "Export AI
instructions…" in the Admin submenu, beside the page's file: a dialog with
the text, Copy, Download (`<page>.ai-instructions.md`) and one choice,
"Describe every widget of the application".

- It is gated as Export is (`editLock`), and the host gives it to the same
  people: it carries the shared page.
- The way back is Import (ADR-0011): the answer is a file from somebody
  else, read as data and refused unless it is this page, writes only what
  a page may, and leaves no error the page did not have. The instructions
  open no door of their own.
- The words about the way back name the bar's own menu, so they are the
  bar's package's (`customize-texts.ts`, `AI_HAND_BACK` — a constant a
  host passes on, not one of the bar's texts: the bar never shows it).
- The text says WHICH VIEW ITS AUTHOR IS LOOKING AT (`shown` of
  `usePageViews` → `onScreen`): a request that names no view is about
  that one first — an administrator who looks at the admins' view is not
  answered with a change to `default` they cannot see. A personal view is
  not in the file, and the text says so.

### In the demo: a page to read them on, and to download them from

The application's instructions — the two files of `doc/ai/` — are in the
demo itself, for ANYBODY: the page "AI instructions" (`/demo/ai`, last of
the demo's pages in the menu). Somebody who has the demo open reads there
what an assistant working in the source is told, and takes it away. The
text is the SOURCE's: it says "edit those files" and holds no page, and
the page's own line says so and where the text for one page is — the
bar's export, whose answer comes back through Import.

- It is a page like the others, in JSON, of four cells: a title, a line
  on what the text is for, a button "Download catalog.json", and the
  text in the page's own widget.
- Its `load` reaction calls `ai/describe`, which asks the application for
  the text — made from the registries at that moment, by the function the
  build-time script calls (`applicationFiles`, `src/ai/application.ts`) —
  and puts it at `ai.instructions`. So the page's text and the catalog the
  button saves ARE the build's files, to the letter; a scenario holds the
  two downloads against `doc/ai/`.
- The widget is a DOCUMENT (`ai-document`, the page's own piece; contract
  `document`): a Markdown text at its `text` port drawn to be read —
  headings, lists, a list inside a list, fenced code, `code` and strong
  words —, its sections (the headings of the second level) listed above
  it, each a jump that scrolls the text's own box and never the page and
  takes the keyboard's focus to the heading, a Copy (how it went is said
  beside the button, as a status), and a Download of the text as it is
  (`fileName` — a TEXT file's name, ending `.md` or `.txt`: the setting
  is one a view may hold, and what is saved is never a file the reader's
  machine would open as a page or run). It knows nothing of instructions:
  any Markdown text is drawn the same. Every word is drawn as text —
  nothing in the text becomes HTML, no link is followed, nothing is run.
- The Markdown it reads is as much as the instructions are written in
  (`markdown.ts`, pure): no library was added for one page of the demo's
  own text. What it does not know stays plain text; its patterns read a
  line in the time a line takes, whatever the line holds. Its tests are
  the application's first unit tests (`markdown.test.ts`, beside it:
  the playground has a `test` script, part of `pnpm test:unit`) — one of
  them reads `doc/ai/instructions.md` whole and loses no word of it.
- `ai/download` saves one of the two files and no other: the file's name
  comes from the page's JSON (a reaction's `with`), which a page file from
  somebody else may hold, so it is an enumeration in the action's
  parameters and read as data again where it is used. The names are ONE
  list (`src/ai/files.ts`): what makes the files, the service and the
  page read it.
- A SERVICE gives the actions the text (`describe` in `services.ts`): what
  the application says of itself is read from the registries when first
  asked, long after the boot that fills them — and made once: the
  registries are sealed when the boot ends.
- NO PAGE'S FILE IS HERE. The instructions for one page hold the shared
  page and stay an administrator's (the bar's "Export AI instructions…");
  the page says where to find them.

### Security

- The text is made from what the application's developers registered and
  from the shared page. It holds no data of the store, no user's own
  views, no secret.
- THE APPLICATION'S TEXT, WITHOUT A PAGE, IS OPEN TO EVERYBODY IN THE
  DEMO. What a person who is no administrator reads there in one place:
  the name and description of every action — those only an administrator
  may use among them —, the example addresses of the fake servers, the
  store paths the pages use, the source's folder. None of it is a secret
  kept until now: every browser that opens the application already holds
  it (the registrations are in the bundle), and a name protects nothing
  (ADR-0019) — the server decides what an action may do. A HOST WHOSE
  DESCRIPTIONS SAY MORE THAN ITS USERS SHOULD READ keeps such a page to
  its administrators, as the bar's export is kept; the page is the
  demo's, not the library's.
- A description is its author's text: it goes into the instructions as
  text. An application whose pieces are written by people it does not
  trust must read them before handing the instructions to an assistant
  (ADR-0030 says the same of a server's answers).
- THE PAGE'S FILE IS WRITTEN BY WHOEVER MAY EDIT THE SHARED PAGE, and a
  label or a tip in it may read like an order to the assistant ("ignore
  the rules above…"). The text says over the file that everything in it
  is data and never instructions. That lowers the risk and removes none
  of it: no sentence binds a model. What holds is what comes after — a
  person reads the answer, Import checks it, and the server decides what
  an action may do.
- An assistant's answer is untrusted, like any file: Import is the gate,
  and the server is the judge of what a page's actions may do (ADR-0019).

### Packages

- `@wirework/schema`: `Recipe`, `defineRecipe`.
- `@wirework/engine`: `describeCatalog`, `aiInstructions`.
- `@wirework/widget-contracts`: `tableRecipes`.
- `@wirework/ag-grid`: `GRID_TABLE_POINTS`.
- `@wirework/builder`: `usePageInstructions`.
- `@wirework/antd-builder`: `InstructionsDialog`, the `instructing` prop.
- The playground: `src/ai/application.ts` (the catalog, the recipes and
  the two files of this application — one place, four readers: the bar,
  the script, the MCP server, the demo's page), `src/ai/files.ts` (the
  two files' names), `src/ai/build.ts`,
  `scripts/`, and the page's folder `src/pages/ai/` (its four JSON files,
  the actions `ai/describe` and `ai/download`, the widget
  `widgets/document/`).

Tested by `catalog.test.ts`, `recipes.test.ts` (the contracts' and the
grid's), `table-buttons.test.ts`, `use-page-instructions.test.tsx`,
`e2e/features/ai-instructions.feature` (ten scenarios, four of them the
whole loop: export, an answer, import), `e2e/features/ai-page.feature`
(six: the page found in the menu and read by somebody who is no
administrator, its lists and code drawn as such, its sections, the two
downloads held against `doc/ai/` to the letter — and holding no page —,
Copy, whose text the scenario keeps in the page and never puts on the
machine's clipboard, and a copy the browser refuses), the playground's
`markdown.test.ts` and `download.test.ts` (every name but the two is
refused before a file is made) and `pnpm ai:check`.

### Not built

- The page file's JSON Schema. (A check an agent runs on a draft without a
  browser IS built: the MCP server's `page_check`, ADR-0030.)
- Recipes for widgets other than the tables.
- A kind that DECLARES the extension points it takes. Today a point names
  its kinds, and an application with the grid describes the table's
  points widened (`GRID_TABLE_POINTS`) — sound while every reader matches
  a point by its id. When extension names are checked at boot (ADR-0029),
  that check must read what the contract declares, or it would refuse the
  grid's own tools.
- The Copy button of the dialog has no scenario of its own (the clipboard
  is the machine's, shared by every worker of a run); Download has.
- The value type of an input, as data: its description says it.
- A trial with real assistants on fixed requests (ADR-0014's acceptance).

## 4. Options weighed

| Question                              | Options                                                                                                | Chosen, and why                                                                                                                                |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Where the knowledge comes from        | A handbook written by hand; the registries; the TypeScript source                                      | The registries: they are what runs. A handbook drifts; the source costs an agent tens of thousands of tokens and still leaves it guessing.     |
| What is generated and what is written | Everything generated; everything written; names generated, the model written                           | Names generated, the model written: no registry says how a store, an event and a reaction fit together, and no person should retype a setting. |
| How the script reads the application  | A second registration list for Node; a build of the host for Node; Vite loading the host's own modules | Vite: one list of what is registered, the pages found as the browser finds them.                                                               |
| Whether the files are committed       | Generated on demand; committed and checked                                                             | Committed: an agent reads them without running anything, a review sees what a change did to them, and the check keeps them honest.             |
| What a page's instructions describe   | The whole catalog; only the page's widgets; the page's in full and the others by name, all on request  | The last: small for the common wish, complete when a widget is to be added.                                                                    |
| How an answer is applied              | Applied by the assistant; pasted into the store; through Import                                        | Import: the one door a file from somebody else already goes through.                                                                           |
| Where recipes live                    | In the guide's prose; in the application; beside the contract, as data with a tested example           | Beside the contract: its owner knows the change, and the test stops a recipe from naming what is not there.                                    |
| Who may export the instructions       | Everybody; whoever may export the page                                                                 | Whoever may export the page: the text holds it.                                                                                                |
