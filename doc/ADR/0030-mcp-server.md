# ADR-0030: An MCP server for Wirework — what is registered, what a check says and what a person gets, as tools an agent calls

- **Status:** Accepted — partly built (the server and its five read tools, for the demo application)
- **Deciders:** the product owner

## 1. Decision

The value is in three ANSWERS, not in the protocol: what may this page
use, is this draft right, what does a role's person get. They cut what
an agent reads about four times — as a command just as well. The server,
`wirework mcp`, is those functions for whoever has no shell, saving no
tokens over the command. A running page is left to a browser server; a
stored application gets proposals, never writes. The owner asked for the
server: its first cut is built — the protocol as a package of its own and
five tools that only read, over the application's own catalog and its own
check ("What is built"). The rest is proposed.

## 2. Problem

**Goal.** We want to know, in numbers, whether an MCP server would make
AI assistants better at building Wirework pages — faster, cheaper, right
more often — before we spend time building one.

**Context.** MCP (Model Context Protocol) is a standard way to give an
AI assistant extra abilities:

- **tools** — functions it can call, such as "check this page";
- **resources** — documents it can read;
- **prompts** — ready-made instructions a person can pick.

A server runs on the developer's machine or on the internet, and most AI
assistants can use one.

Today an assistant working with Wirework can only read files and run
commands. To learn which widgets exist it reads the library's source
code — about fifty thousand tokens before it writes anything. To check a
page it has to start the application. An MCP server sounds like the
answer. It is also one more thing to build and to maintain, so the
question is what it really adds.

**Scope.**

- In: what an MCP server could offer; how much it saves, measured; who
  benefits; what has to come first; security.
- Not in: building it. This record is the investigation and a proposal.

**Acceptance criteria.**

- The record says in numbers how much an assistant has to read with such
  help and without it.
- It separates what comes from the server itself from what a plain
  command gives just as well.
- It says who needs the server and who does not.
- It lists what the server would offer, and what it must never be
  allowed to do.
- It names the measurement that decides whether to build it.

What an agent has today when it works with Wirework:

- **Files and a shell.** What a host registered is known by reading
  `install.ts` and the packages. ADR-0014's catalog and `pages:check` are
  not built.
- **One file carries the facts.** `CLAUDE.md` lists every e2e step and
  what every demo page shows, in lines tens of thousands of characters
  long, loaded into every session whether the work needs them or not.
- **A check means a boot.** Validation's sentences appear in the browser
  or in a unit test. A draft cannot be checked before it is on disk.
- **What a role sees is computed** — the base, the roles, the user's own
  — by pure functions nothing outside a page can call.
- **A running page says much** (`data-*` on everything,
  `wirework.requests()`), and only the e2e suite reads it.
- **A shell command is approved by its text.** `CLAUDE.md` needs a page
  of rules to keep an agent's commands from stopping the work, and every
  one-off question becomes a script file.

ADR-0014 put an MCP server off "until a second host embeds Wirework".
ADR-0029 makes an agent the usual author of a client's page: that is the
second host.

## 3. Details

### What it is worth, in numbers

One task, three ways: "an invoices page with a grid table, its own cell,
a row action and a filter in the filters menu". What the agent reads
before it writes — the files' sizes are measured in this repository, at
about four characters a token; the answers' sizes are estimates until
the core exists.

| The agent has                                                     | It reads                                                                                                                                                                                                        | About                           |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| **A. The library's files** (today)                                | the tables' contracts (49 k characters), the table-view loader (37 k), the page's and reactions' schemas (41 k), how things register (25 k), five READMEs (28 k), ADR-0024 (13 k), one page as an example (8 k) | 200 k characters, 50 000 tokens |
| **B. The playbook and the catalog as files** (ADR-0014, ADR-0029) | the playbook (5 000 tokens), the catalog whole (15–22 000) or the right parts of it (4–6 000), an example page (2 000)                                                                                          | 11 000–29 000 tokens            |
| **C. The answers, by a command**                                  | the playbook, eight answers of a few hundred tokens each, the page                                                                                                                                              | 11 000–13 000 tokens            |
| **D. The answers, by the server**                                 | the same, and the twelve tools' descriptions in every session                                                                                                                                                   | 13 000–16 000 tokens            |

- **From A to C is the saving: about four times less read**, some
  forty thousand tokens a task. A session sends its whole context again
  at every step, so over forty steps it is forty thousand tokens carried
  forty times — at a cached price, a dollar or two a page.
- **From C to D is nothing, or a little worse.** A tool answers what the
  command answers; the tools' descriptions cost two or three thousand
  tokens whether they are used or not.
- **So tokens are not the reason for a server, and money is not the
  reason for any of it.** A dollar a page does not pay for a week of
  work.

What is worth the work, and has no number yet:

- **Right at the first try.** A page that fails its check costs a round —
  minutes and a step each — and a page that passes while using another
  page's piece costs a review. The draft check and the answer by scope
  are aimed at exactly these. How many rounds they save is what
  ADR-0029's five fixed requests measure; nobody knows before.
- **What is true of THIS application.** The library's files say what
  CAN be registered. Only the registries say what IS, and under which
  name.
- **Room in the context.** Fifty thousand tokens of reading crowd the
  work out: the session forgets its beginning sooner and is summarised
  sooner. In this repository `CLAUDE.md` alone is 139 k characters —
  some 35 000 tokens in every session, used or not.

The order that follows: the catalog, the check and the command first —
they hold the value for a client with a shell. The server after, for
those who have none.

### What a server adds, and what it does not

| An agent needs to           | With the library's files (today)        | With the answers — a command or a tool                                       |
| --------------------------- | --------------------------------------- | ---------------------------------------------------------------------------- |
| know what exists            | reads the contracts and the READMEs     | asks, and gets the three entries that match                                  |
| know what THIS page may use | reads `install.ts` and works it out     | `catalog_find` with the page: the common pieces and the page's own, by scope |
| check a draft               | boots the application, or writes a test | hands the JSON over; gets the problems with codes and places                 |
| know what a manager gets    | boots, signs in as one, looks           | `page_resolve`: the view, each cell's widget template, where each came from  |

What the server adds to the command:

| An agent needs to     | With the command                  | With the server                                                       |
| --------------------- | --------------------------------- | --------------------------------------------------------------------- |
| find the tools at all | must have read `AGENTS.md`        | they are listed to it, with their inputs, when the session starts     |
| work with no shell    | cannot                            | a desktop assistant, a chat, an editor's assistant                    |
| be allowed            | each command approved by its text | each tool by its name; the read-only ones say so and are allowed once |

What it does not add:

- **Nothing an agent with a shell cannot do** with `wirework … --json`
  and a good playbook. The server is a shorter road, not a new place.
- **No control.** An agent with a shell goes around a tool. The checks in
  CI, the review and CODEOWNERS (ADR-0029 "Security") stop a wrong
  change; the server only makes a right one more likely at the first try.
- **One more public surface**: tool names and the shape of their answers
  are depended on the day somebody's playbook names them.

### Who it helps

| Who                                                  | With                                                  |
| ---------------------------------------------------- | ----------------------------------------------------- |
| An agent adding a client's page (ADR-0029)           | the catalog by page, the draft check, the scaffolds   |
| A reviewer                                           | what a page uses, what a role gets, who names a piece |
| A tester writing a scenario, who writes no code      | which steps exist; whether a scenario uses only those |
| Whoever builds Wirework itself, in this repository   | the steps and the demo's facts asked for, not loaded  |
| An administrator with an assistant and no repository | a stored application read, and a change PROPOSED      |

### The source server: `wirework mcp`

The client starts it in the repository; it talks over standard input
and output, with no network and no secret. It reads the application as
the check does: the registries built the way `boot.ts` builds them —
registered, never rendered (ADR-0014's script) — and the pages' folders.

| Tool             | Takes                                         | Answers                                                                                           | Writes |
| ---------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------ |
| `catalog_find`   | `query?`, `sort?`, `page?`                    | at most twenty entries, a line each: sort, name, scope, description                               | no     |
| `catalog_get`    | `sort`, `name`                                | the whole entry (below)                                                                           | no     |
| `page_get`       | `page`                                        | the page's file, its list of pieces, its scenario's path                                          | no     |
| `page_check`     | `page`, `files?` (a draft of any of the four) | what boot would say: `{ code, severity, at, sentence, fix }` each                                 | no     |
| `page_resolve`   | `page`, `roles`, `view?`                      | the view chosen; a cell: widget, widget template, settings, `when` — and the layer each came from | no     |
| `pieces_check`   | `page?`                                       | `wirework check --json`                                                                           | no     |
| `piece_usage`    | `name`                                        | the pages, templates and roles that name it; its scope; whether a use needs it widened            | no     |
| `steps_find`     | `query`                                       | the scenario steps that match: the words, the file, a line that uses it                           | no     |
| `scenario_check` | a feature's text or path                      | the steps that do not exist, and the nearest that do                                              | no     |
| `page_new`       | `page`                                        | the files written                                                                                 | yes    |
| `piece_new`      | `sort` or point, `name`, `template?`          | the files written and the line added to `pieces.ts`                                               | yes    |
| `piece_move`     | `name`, `to`                                  | the folder moved, the lists changed                                                               | yes    |

- **What `catalog_get` answers** is ADR-0014's `Catalog` entry, with
  ADR-0029's additions. A widget: its ports, events, settings with their
  defaults, an example. An action: its parameters and the services it
  `uses`. An extension point: what its component is given and may do,
  the widgets that accept it, its standard names and the registered
  ones.
- **`page_check` with `files` checks a draft**: the JSON handed over
  stands in for the file on disk, and nothing is written. `at` is a file
  and a JSON pointer; `fix` is one sentence. It is the reason to have
  the server at all: an agent gets it right before it writes.
- **`page_resolve` is the engine's resolution**, run with the roles
  given. It answers "what does the manager see" and "why is this cell's
  template `admin`" without a browser.
- **Twelve tools, and no more without a reason.** Every tool's
  description is in every session's context.

Resources — whole documents, for a client that wants them:

| Address                   | Is                                                                      |
| ------------------------- | ----------------------------------------------------------------------- |
| `wirework://playbook`     | ADR-0029's tree, tables, steps and ten rules — the one text, not a copy |
| `wirework://catalog`      | the catalog whole, as ADR-0014 writes it                                |
| `wirework://pages/<page>` | a page's file                                                           |
| `wirework://schema/page`  | the page file's JSON Schema                                             |
| `wirework://codes/<code>` | a refusal: what it means, how to mend it                                |
| `wirework://runtime`      | what a running page says of itself (below)                              |

Prompts — a person picks one; it is ADR-0029's "What an agent does" with
the page filled in: `add-page`, `add-piece`, `change-page`.

Rules of the server:

1. **One core, two faces.** Every tool is a function the command-line
   tool has. The server holds no logic of its own, so the command and
   the tool cannot disagree.
2. **Answers are small**: a cap on entries and on characters, `more`
   when there is more, and the fields named — data, not prose.
3. **Codes are the command's** (`WW-P012`), stable in both.
4. **A read-only tool says so**, and is one: no file, no network, no
   code of a page run.
5. **The three that write** write what the scaffold writes, to a path
   made from a name that passed the grammar, inside the application's
   `src/`. They say every file they touched.
6. **Tool names and answers are a public surface** — part of ADR-0017's
   source-layout surface: experimental at first, then never changed in
   a patch.

### An exchange

"The invoices page needs an Overdue switch in the filters menu."

1. `catalog_find({ query: "overdue", page: "invoices" })` — nothing.
   `catalog_get({ sort: "table/menu-filters" })` — what a menu filter is
   given, that the grid table alone accepts it, the standard `values`,
   `text`, `dates`.
2. `piece_new({ sort: "table/menu-filters", name: "invoices-overdue" })`
   — four files, and the line under `extends.table`.
3. The agent fills the component, the hook and the test, in its editor.
4. `page_check({ page: "invoices", files: { widgets: … } })` — "WW-V031
   at `widgets.json#/widgets.invoices.table/default/filtersMenu/0`: the
   filter `invoices-overdu` is not registered; the page may use
   `invoices-overdue`". Mended before anything is saved.
5. `page_resolve({ page: "invoices", roles: ["manager"] })` — the
   manager's table is the widget template `manager`; the filter is in it.
6. `pieces_check({ page: "invoices" })` — nothing to report.

### A running page: a browser server, and a page that can be read

What only a running page knows — what is on the screen, what the store
holds, which events fired — is not this server's. Browser servers exist
(Playwright's, Chrome DevTools'): they open a page for an agent, press,
read the accessibility tree and the console. Wirework's part is to be
READABLE to them, and it nearly is:

- **Every fact is an attribute or a role already**, because the e2e
  suite reads them: `data-page`, `data-view`, `data-when`,
  `data-problem`, `data-loading`, the test ids.
- **The console's `wirework` grows and moves to the host template's
  `devtools/`**: beside `requests()` and `loaded()`, `problems()` (the
  page's problems and warnings), `plan()` (the resolved page), `events()`
  (the log), `state(path)`. A development build only; `devtools/` stays
  deletable.
- `wirework://runtime` lists those attributes and calls, generated from
  the code that sets them.

The browser server runs the one approved browser, without a window,
against a development server of its own port — never the e2e suite's.

### Scenarios' steps

`steps_find` and `scenario_check` read the application's step
definitions. A tester asks an assistant "which steps are there for a
table's filters" and "does my scenario use only steps that exist" and
writes no code; a new step is still a tester's to approve (ADR-0029).

In this repository the same tools — with the demo's facts as a
resource — let `CLAUDE.md` shrink to rules: what each feature's steps
are and what each demo page shows is asked for when a task needs it.

### A stored application: proposals, not writes

When ADR-0028 is built, a second, REMOTE server stands beside the
application's own server, over the `AppStorage` port, signed in as the
person:

- **Reads**: `app_list`, `app_read`, `app_history`, `app_diff`,
  `upgrade_report` (the rehearsal: which documents upgrade clean and
  which are locked), `name_usage` (the stored pages that name a piece —
  what ADR-0029 needs before a piece is removed).
- **One write, `app_propose`**: a document and the revision it was made
  from. The server runs Import's plan (ADR-0028) and keeps it as a
  PROPOSAL with a link. A person opens the link in the application,
  reads the plan and applies it there — through `write`, with its
  compare-and-swap and every rule.
- **Never**: a revision written, a Restore, `upgradeAll`, `rollbackAll`.

This is how the requests that need JSON alone ("a Due date column for
the managers") are done with no developer and no release — and why the
assistant must not write. A stored page holds other people's text —
titles, labels, notes — and an assistant that reads it and may write
live can be led by it. Reading and proposing keeps a person between.

### Security

- **The local server runs as the developer.** It ships inside
  `@wirework/cli` — no new package to trust, pinned by the lockfile.
  `.mcp.json` is code: under CODEOWNERS, and each person approves a
  repository's server once.
- **What a tool answers is data.** A piece's description is written by
  its author, an agent included: capped, plain text, in a field. A
  tool's OWN description is the library's fixed text, never made from an
  application's data.
- **The source server has no network and no secret**, and runs no code
  of a page: widgets are registered, never rendered.
- **The remote server acts as the signed-in person**, never as an
  account of its own; the application's server is the judge (ADR-0028
  rule); a proposal's `cause` says an assistant made it.
- **A browser server is for a development build with development
  data.** Never a signed-in production session.
- **None of it is a control** — said above, and again here.

### Setting it up

```json
// .mcp.json — in the client's repository
{
  "mcpServers": {
    "wirework": { "command": "pnpm", "args": ["exec", "wirework", "mcp"] }
  }
}
```

`AGENTS.md` (ADR-0014) says both roads once: with the server, ask it;
without, the same answers are `wirework … --json` and `doc/authoring/`.

### How it is tested

A parity test calls every tool and its command and compares the
answers; ADR-0029's fixture application gives every refusal's code
through `page_check`; a protocol test starts the server, lists the tools
and calls each; a size test holds every answer under its cap and the
tools' descriptions under a budget.

### Phases, each measured

0. **ADR-0029's baseline** — the five fixed requests on today's
   structure — also counts the context spent and the commands that
   stopped for approval.
1. **The core with `--json`** (ADR-0029's phase 2). Needed with or
   without a server.
2. **The read tools and the steps.** The five requests again. The server
   is kept only if it moves the numbers: checks green at the first try,
   context spent, hand-overs.
3. **The scaffolds as tools, the prompts, the console's `wirework`.**
4. **The stored application's server** — after ADR-0028.

### What is built

The owner's word decided point 1 below: the server is built, before the
measurement. What is built is the part every later phase needs.

- **`@wirework/mcp`** — the protocol and nothing else: `createMcpServer({
name, version, instructions, tools, resources })` gives `handle(message)`,
  pure, and `serveLines` carries it over standard input and output, one
  JSON message a line. It speaks `initialize`, `ping`, `tools/list`,
  `tools/call`, `resources/list`, `resources/read`. No dependency: the
  official SDK was not needed for these six methods, and is one package
  less to trust. A tool that throws is an ANSWER (`isError`) the model
  reads; arguments are checked against what the tool declares — its own
  names only, never one every object answers to. What the client asked
  wrongly is refused by JSON-RPC's code for it; a failure of the server's
  own is an internal error (-32603). A batch — which one of the three
  protocol versions spoken lets a client send — is answered as a list. A
  tool's data goes out as JSON on one line: an indent is paid for by
  every session.
- **`freshServer(current)`** — a server made anew for every message, for
  answers that come from files which change while it runs. When it cannot
  be made, a request is answered with why and the next one asks again.
- **The application's tools** — `apps/playground/src/ai/tools.ts`, plain
  functions over what ADR-0032's instructions are made of:

  | Tool           | Takes             | Answers                                                                                               |
  | -------------- | ----------------- | ----------------------------------------------------------------------------------------------------- |
  | `guide`        | —                 | how a page works, the rules, the recipes — the instructions without the catalog                       |
  | `catalog_find` | `query?`, `sort?` | at most twenty entries, a line each, `more` counting the rest, and the sorts there are                |
  | `catalog_get`  | `sort`, `name`    | the whole entry: a widget's inputs, events and settings; an action; a recipe; a page's route          |
  | `page_get`     | `page`            | the page's file from its folder                                                                       |
  | `page_check`   | `page`, `file`    | `{ ok, warnings }` or `{ ok: false, problem }` — the engine's `importPageFile`, the check Import runs |

  The sorts are `widget`, `action`, an extension point's id
  (`table/row-actions`), `predicate`, `appearance`, `layout-engine`,
  `recipe`, `page`. Resources: `wirework://instructions`,
  `wirework://catalog`, `wirework://pages/<page>`.

- **`page_check` is the application's own check**, not a second one: a
  draft is checked as a file from somebody else is at Import — this page,
  only what a page may write, no error the page did not have — against the
  registries the host booted. Nothing is written. It answers the FIRST
  thing wrong, as Import does; a page whose source cannot be read is an
  error, never checked against an empty page in its place.
- **The process** — `node apps/playground/scripts/mcp.mjs`, named in
  `.mcp.json` at the repository's root. It loads the host's own modules
  through Vite (`scripts/host.mjs`, ADR-0032) and boots the host as the
  browser does: registered, nothing rendered, no page opened. There is no
  package script for it: pnpm writes its own lines to the standard
  output, which carries the protocol alone.
- **No port is opened.** Vite runs in middleware mode with its WebSocket
  server off (`ws: false` — without it Vite listens for a browser's hot
  updates even here).
- **The answers follow the source.** An agent asks, writes a page file,
  and asks again: the second answer must be of the file it wrote. Vite
  watches the files it loaded, the process asks it for the application's
  server at every message (`freshServer`), and a module is loaded anew
  once a file under it changed — the host boots again only then. It
  follows a moment after the write, when the file watcher has told of it:
  nothing at an agent's pace, and not nothing. A source that cannot be
  loaded (a JSON file left broken) is an answer that names the file
  (`host.mjs` puts the file Vite's error carries into its message); once
  it is mended the server answers again.
  The part that carries the messages (`src/ai/serve.ts`) imports nothing
  of the application, so a broken page cannot end the process. A file
  CHANGED is Vite's to notice — it forgets the module and whatever
  imports it; tried by hand for a page's JSON, a piece of the application
  and a contract of a workspace package. A file ADDED or REMOVED changes
  what a glob finds (a new page's folder), and telling the globs' modules
  of it is part of the hot updates this process turns off: `host.mjs`
  forgets every module instead — so the host boots again at the next
  message after ANY file is added or removed under the playground, an
  editor's save through a temporary file among them: a second or two,
  paid at an agent's pace. (Turning the hot updates on would forget only
  the globs' modules; it was left off, with the port they open.) Files
  added outside the playground's
  folder are not watched — they matter only once a file already loaded
  imports them, which is a change.
- **Every tool only reads**, and says so (`readOnlyHint`). The tools' own
  descriptions are fixed text, about 2 600 characters in all — what every
  session pays.
- **Tested**: the protocol and the transport by unit tests
  (`@wirework/mcp`); the server as a client meets it by
  `scripts/mcp-check.mjs` — the process started, greeted, every tool
  called with a page of the application, a draft that works and three
  that do not, the descriptions held under a budget; an answer that does
  not come within a minute, a server that does not end with its input
  and one that ends badly fail it. It only reads. That the answers follow
  the files is proven beside it, end to end, by `scripts/host-check.mjs`:
  the very function that serves the application (`serveFollowing`,
  `scripts/serve.mjs` — `mcp.mjs` is one call of it) serves a small
  application of the check's own making — a glob over JSON files and a
  tool that reads it, in `.claude-tmp/host-check/`, ignored by git and
  removed when the check ends — and is asked over its streams as a client
  asks: a file changed, broken (the answer is the error, naming the
  file), mended, added, removed. NEVER on the real application's source:
  a dev server that is running, an agent's own MCP server and a suite in
  another terminal all watch those files. Both are part of `pnpm
ai:check` and so of `pnpm check`.

Departures from the design above: the server is a package and a script of
the application, not `@wirework/cli`, which does not exist yet; "one core,
two faces" holds in that the tools, the build-time script and the builder's
export call the same functions, but there is no `--json` command beside
them; codes (`WW-P012`) are not built — a problem is the engine's
sentence.

### Not built, and not in this record

- `page_resolve`, `pieces_check`, `piece_usage`, `steps_find`,
  `scenario_check`, the three scaffolds that write, the prompts, the
  refusal codes, a parity test with a command, the measurement.
- The console's `wirework` that says more, and the stored application's
  server.
- An assistant INSIDE the builder — a panel that changes the page being
  built. A product of its own; `app_propose` is the door it would use.
- A hosted server for Wirework's own documentation — when the packages
  are public.
- A tool that asks the person a question or the client's model for text.
- Left from the reviews of what is built, on purpose: no cap on an
  answer's size (a page's file is as long as the page; only the indent
  went); `page_check` takes the page file whole, not the four files of
  its folder, and answers the first thing wrong, not all of them; a
  tool's argument is a text, a number, a flag or an object — no list.

### For the owner to decide

1. **Whether to build it**: DECIDED — the owner asked for it; the first
   cut is built ("What is built"). The measurement is still owed.
2. **Where it lives**: `wirework mcp` inside `@wirework/cli` (proposed)
   or a package of its own — today the protocol is `@wirework/mcp` and the
   server a script of the application.
3. **The scaffolds as tools** (proposed: they write what the command
   writes) or a server that only reads.
4. **A running page**: a browser server and a console that says more
   (proposed), or a bridge of Wirework's own.
5. **`CLAUDE.md`'s steps and demo facts moved** to where the tools read
   them (proposed) — it changes how agents work in this repository.
6. **A stored application**: proposals only (proposed), or no server
   there at all.

## 4. Options weighed

### Whether a server is needed

- **No server: the command and the files** (ADR-0014 as it stands). The
  cheapest, and right until a measurement says otherwise. It leaves out
  whoever has no shell, and spends context on whole files.
- **The server as the only door.** CI needs the command anyway, and an
  agent without MCP would have nothing.
- **Both, one core** (chosen): the command for CI and for scripts, the
  tools for a conversation.

### What it serves

- **Documents only** (the catalog as a resource, no tools): whole files
  again, no question answered, no draft checked.
- **A server a package** (`@wirework/ag-grid` its own): several to set
  up, and the catalog built from the registries holds every package
  already.
- **The playbook as a skill or a file, in place of a server**: right for
  the HOW — the steps and the rules cost nothing to serve — and it
  cannot say what THIS application registered or check a draft. So
  both: the playbook is a text (the server's resource is the same
  file), the facts are tools.
- **The JSON Schema in an editor**: it completes and catches a wrong
  shape; it cannot follow a widget template (ADR-0014) or know a scope.
- **A language server**: the same facts for an editor's squiggles.
  People build pages in the builder, agents in a conversation; nobody
  types the JSON long enough to need it.

### A running page

- **A bridge of Wirework's own** — the server talking to the open page
  through the development server: a second remote control into a
  running application, to secure and to keep, for what a browser server
  already gives.
- **Nothing**: an agent would check its page by the tests alone. The
  scenario is the proof; a look at the page finds what a scenario did
  not think of.

### A stored application

- **Tools that write a revision**: one misled assistant away from
  everybody's page. The history would undo it; the proposal prevents it.
- **Read only, no proposal**: safe, and the assistant's work ends in a
  JSON file somebody pastes into Import — the same plan, by hand.

### Risks accepted

- **Two faces to keep in step.** The parity test is the answer.
- **A dozen descriptions in every session's context.** Short, and
  counted by a test.
- **It will be taken for a control.** The record says twice that it is
  not.
- **A protocol that still changes.** The server is an adapter of a few
  hundred lines over a core that does not know the protocol.
