# ADR-0028: An application in storage — exported, imported, upgraded and rolled back without losing what people built

- **Status:** Proposed — not built
- **Deciders:** the product owner

## 1. Decision

A custom application — its pages, their routes, what every role says — is
ONE document kept as immutable REVISIONS behind a storage port (a browser,
a database): a save, an import, an upgrade and a rollback each write a new
one. An operator moves the storage's data format; until then a new build
upgrades in memory and writes nothing. A migration's mistake can pause
editing; it cannot lose or silently change what is stored. Files and
stored documents are data: capped, checked, never trusted. Not built.

## 2. Problem

**Goal.** People build whole applications with Wirework and keep them
for years — in their browser or in a database. Every upgrade of our
product leaves their application as they built it. Their work is never
lost and never changed behind their back. And they can take it out as a
file and bring it back in.

**Context.** What a customer builds is worth more to them than the tool
they built it with. One upgrade that damages somebody's application is
remembered longer than any new feature. And helping a user whose
application was saved three years ago, by a version nobody runs any
more, is the most expensive kind of support.

Today saving simply writes over the only copy. There is no history and
no way back, and a failed upgrade is saved along with everything else.

**Scope.**

- In: a whole multi-page application treated as one thing; keeping it
  safely for years; upgrading it; going back to the previous version of
  our product; getting an application back as it was; two browser tabs
  or two people saving at once; export and import; protection against
  harmful files and data.
- Not in: one user's personal layouts (ADR-0017 covers those); the
  customer's own database and its backups; several people editing the
  same page at the same moment.

**Acceptance criteria.**

- An application is exported as one file and imported again — in place
  of the current one, or as a new one — after the user has been shown
  what will change.
- An upgrade changes nothing in storage until the person responsible
  switches it on. Before that it is tried out on the real data, and the
  result is reported.
- If an upgrade step fails or produces something wrong, the people it
  touches still see their application but cannot edit it until that is
  sorted out. Nothing is destroyed, and nothing is changed without them
  knowing.
- If we go back to the previous version of the product, it shows the
  last state it understood.
- Any earlier state of an application can be brought back.
- Two people, or two tabs, saving at the same time never overwrite each
  other without being told.
- A harmful or broken file is refused, with a reason, before anything is
  done with it.
- A user who comes back after three years opens their application.

What each of these needs, against what there is:

| Needed                          | What there is                                                                                                  |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| An application as one thing     | Pages one by one (ADR-0011's page file)                                                                        |
| Kept for years                  | `SaveTrees` hands the host both trees whole: no revision, no history; the demo keeps nothing                   |
| Upgraded safely                 | ADR-0017's door upgrades in memory; the next save writes the result over the only copy, a failed step included |
| The build rolled back           | The older build is locked out of newer data (ADR-0017: "rollback is the weak point")                           |
| My application as it was        | Nothing                                                                                                        |
| Two tabs, two builds, two of us | The newer-data guard is one tab deep (ADR-0019, finding 8); the last save wins                                 |
| A file from somebody else       | Import page's checks, for one page                                                                             |

What goes wrong over years, and what this record answers:

1. A step is wrong: it throws, it makes something invalid, or — the worst
   — it makes something valid that is not what the person built.
2. Data nobody imagined: edited by hand, written by a build that had a
   bug.
3. The build goes back after the data went forward.
4. Two tabs, two builds or two people write at once.
5. Storage fails: no room, a browser cleared, half a write.
6. A user comes back after three years.
7. The people who wrote the steps have left.
8. A file, a stored document or its format stamp is hostile.

Nobody can promise that an upgrade step will never have a bug. What CAN
be promised: a step's mistake never destroys saved work and never changes
it behind its owner's back. The most it may do is PAUSE editing for the
people it touches, with their application on screen and a way out. That
is the promise this record makes; point 1 below is where the owner
changes it.

## 3. Details

Four promises, in this order: what I built is never destroyed by the
application — not by an upgrade, an import, a rollback or another tab; my
application opens after every upgrade; I can go back to any version
today's rules still allow; a file I am sent cannot do more than a page
author could.

### In one page

Three words: a document's FORMAT (its stamp `versions`, a number per
owner — ADR-0017), its REVISION (which save, counted from 1 by the
storage), and a PIN (the newest revision of each format the document ever
had; never removed).

On open:

1. Read the head. A head of a format this build does not read: show the
   newest pin it does read, read-only, and say so.
2. A head older than the build writes: upgrade it in memory through the
   door. The stored revision is not touched.
3. The storage is still at the older format (the operator has not moved
   it): show the upgraded copy, editing paused, report how the upgrade
   went. Nothing is written.
4. The storage is at this build's format: a CLEAN upgrade is written as a
   new revision; one that is not clean is shown, its editing locked, and
   reported.

On save:

5. Write the whole document with `base` = the revision this tab last read
   or wrote. The storage accepts it only when `base` is still the head
   and the document is in the storage's format.
6. Somebody saved in between: pages only they changed are taken, pages
   only I changed are kept; a page both changed is a question to me.

Going back:

7. Restore writes an old revision, read through today's checks, as a new
   head. Nothing is removed.

### The application document

An application is the SHARED configuration of a host: what `viewModels`
holds for every page. In storage and in a file it is one shape:

```json
{
  "kind": "wirework-app",
  "version": 1,
  "versions": { "wirework": 7, "app": 3 },
  "app": { "id": "operations", "name": "Operations" },
  "order": ["inventory", "orders"],
  "pages": {
    "inventory": {
      "route": { "path": "inventory", "title": "Inventory", "menu": true },
      "templates": {},
      "on": {},
      "widgets": {},
      "roles": {}
    }
  }
}
```

- A page is ADR-0011's page file without its envelope. A widget template
  two pages hold is identical in both (ADR-0011's rule), and a save
  writes it to every page that holds it.
- `route.path` is RELATIVE to where the host mounts the application; the
  host's router reads the routes from the document, and its menu reads
  each page's title and `menu` in `order`. A menu with sections and
  entries by role stays the host's code (ADR-0025).
- A page that exists only in storage has no code: its store root starts
  empty and its data arrives through its `load` reactions.
- A page's id is permanent; what a person renames is its title and
  address.
- `version` is 1 and stays 1: another envelope would be another `kind`.
- A user's own views are another document, one a user and application
  (`userViewModels` as it is), with revisions of its own.
- Never in either: rows, the session, `app.settings`, permissions, who
  holds which role. Configuration only.

The store is unchanged. `mergeApp` gives the trees the resolver reads
today, `appFile` cuts them back; `openApp` keeps the document OUTSIDE the
store, so a host whose store holds one page at a time (the playground's)
saves that page into it. A page is added or removed by `addPage` /
`removePage`, never by being absent from a tree.

### The storage port

A package of its own, without React (`@wirework/app-storage`):

```ts
interface AppStorage {
  format(): Promise<FormatStamp>;
  list(): Promise<readonly DocumentId[]>;
  read(id: DocumentId, revision?: number): Promise<Revision | undefined>;
  history(id: DocumentId): Promise<readonly RevisionInfo[]>;
  write(
    id: DocumentId,
    next: { document: unknown; base: number | null; cause: Cause },
  ): Promise<Written | Conflict | Refused>;
}
```

- **`write` compares and swaps**: `Written` only when `base` is the head.
  `Conflict` carries the head. `Refused` carries a code: `format` (the
  document is not in the storage's format), `too-large`, `read-only`,
  `forbidden`, `no-room`.
- **`format()` is the one format the storage takes.** Moving it is an
  operator's act (below), not part of the port a page author's browser is
  given.
- **Revisions are immutable**, and no client removes one. What is kept is
  the adapter's policy within two rules the port's test suite holds: the
  head and every pin stay; nothing newer than the head is touched.
- `cause` (`edit`, `import`, `upgrade`, `restore`, `rollback`) is a note
  for the history. No right depends on it.
- Adapters: `memoryStorage` (tests), `browserStorage`, `httpStorage`. A
  host writes its own against `storageContract(adapter)`, the suite that
  says an adapter keeps the promises — with a storage underneath that
  fails at the n-th call, so half a write is a test.
- `openApp(storage, { app, user, registry, layoutEngines, migrations })`
  is what a host calls. It does "In one page" and returns the document,
  the trees for a page, `save`, `addPage` / `removePage`, `history`,
  `restore` and the lock in force. `EditableTrees` and `SaveTrees` move
  from the builder to the schema package as types, so the builder's one
  write path takes `save` as it takes a host's today.

A host that keeps writing its own `SaveTrees` keeps ADR-0017's guarantees
and none of this record's.

### Saving

- A conflict is settled by EQUALITY of pages against the revision both
  started from: theirs where only they changed, mine where only I did —
  then validated as one document. A page both changed asks: "<name> saved
  this page while you were editing" — Reload theirs, or Save mine over
  theirs (theirs stays in the history). Nothing is merged inside a page.
- `Refused: format` in a tab of an older build: "The application was
  updated — reload", with "Download my changes" (the page being edited,
  as a page file), so no work is lost.
- A failed write is the builder's `SaveError`: the page on screen keeps
  the change and says it is NOT saved.
- An import and a restore write the storage FIRST and load the page from
  the new head; they never pass through the store on the way.

### Upgrading

`upgradeApp` is `mergeApp` → the door (`upgradeTrees`) → `appFile`, plus
the proof. The door stays the one place a format changes.

**Clean** means: no step reported a problem; every document parses; and
validation against today's registries finds no error AT a template, a
cell or a reaction that a step changed. An error elsewhere — a widget the
host removed on purpose — is reported and is not a lock: it is the
problem box an author removes.

**The storage's format moves when an operator moves it** — never because
somebody opened a document:

1. The new build is deployed. Every open upgrades in memory and calls the
   host's `onUpgrade({ document, from, to, clean, problems })`. Editing is
   paused (`EditLock` `"update-in-progress"`); everything shows. Builds
   still on the old code read and write as before. THIS IS THE REHEARSAL,
   on the real data, with nothing written: going back now costs nothing.
2. The reports are clean, or every unclean one is explained. The operator
   FINALISES: `upgradeAll(storage)` moves the format and writes every
   document that upgrades clean, cause `upgrade`. The revision each came
   from is now a pin.
3. From then on older builds are refused (`format`) and say "reload".

A host that rehearsed on a copy of its database finalises in its deploy
script, and the pause is seconds. In a browser the person is the
operator: the build that opens the application finalises at once.

A document that is NOT clean is never written by an upgrade. It shows
from the upgraded copy — a piece whose step failed is a problem box and
is not rendered — and its editing is locked (`"upgrade-pending"`), with
two ways out:

- the corrected step. It ships as a PATCH — the wrong one wrote nothing —
  and upgrades the document from the original;
- **Edit anyway**, for whoever may edit the document: asked, naming the
  pieces that stay broken, it writes the upgraded copy. The pin keeps the
  original.

A user's views are upgraded with the application they are laid over, and
proved and written apart: a user whose views are not clean keeps the
shared pages and loses only the editing of their own. An upgrade DROPS a
user's entry it cannot match to a cell — it cannot know its kind, and
must not stamp current what it did not upgrade; the entry stays in the
revision before.

Two tabs that upgrade at once: the loser re-reads and takes the winner's
head, silently — nobody edited anything.

`problems` in a report are a step's id, a place and a code. Never a
value, never an exception's text: a setting holds customer text.

A host's brake for an incident: `openApp({ readOnly })`, driven by a
runtime flag — an `EditLock` (`"read-only"`), so nothing is changed on
screen that cannot be saved, and a `Refused` from the storage as well.

### What a step may be

Added to ADR-0017's four rules:

- **A released step is frozen.** Its output for every document of the
  corpus is a committed file; a change that alters one fails the build.
  The one edit allowed is for input the step did NOT handle — it threw,
  or made something invalid — because that output was never written.
- **A step imports nothing that changes**: the verbs and the schema
  package's path helpers. Never a contract or a widget — a step must
  still run when the thing it migrates is gone.
- **A format is a set of steps**; the registry refuses a gap in an
  owner's formats when it is sealed. Two teams' steps meet at merge,
  where the second takes the next number.
- **Places by owner.** An owner other than `wirework` and `app` registers
  `settings` and `template` steps only — a third party's widget package
  cannot rewrite a cell, a reaction or a page.
- **Two more verbs**, when an application kept in SOURCE first needs
  them: `renamePage(from, to)` and `removePage(id)` (ADR-0011's known
  gap), over the document, its `order` and every user's entry. Verbs
  only — no free function over a whole document.
- **An owner is never unregistered.** A package that leaves keeps its
  last format registered, or every document that names it reads as
  "newer".
- **The floor does not move while a browser holds data.** A database is
  brought forward by a batch; a browser cannot be, and its user returns
  when they return. Steps are pure, frozen and tested by the corpus: the
  cheapest code to keep.
- The verbs test a document's OWN keys (`Object.hasOwn`): a key named
  `constructor` is data.

Adding a change that is not additive, start to end:

1. `pnpm migration:new <owner> "<what changes>"` writes the step with the
   next number and its `description`, the corpus folder for the format
   left behind, the stored-application fixture for the e2e suite, and the
   line under ADR-0017's "The chains".
2. The author writes the step from the verbs and commits the outputs
   `checkMigrations` produces.
3. Somebody who is NOT the author reviews the outputs' diff: it is the
   only place a valid and wrong result can be seen before it ships.
4. The release notes say the format changes; the operator's runbook is
   "Upgrading", three lines.

### Going back

| What goes back                             | What happens                                                                                                                                                                                                                                                             |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **My application** ("History", Restore)    | The history lists the revisions — when, who, why. Restore says which later versions it puts aside, then writes the chosen one, through today's door and validation, as a NEW head. A version today's checks refuse is not restored, and the dialog says why              |
| **The build, before the format was moved** | Nothing was written in the new format. The old build reads and writes everything                                                                                                                                                                                         |
| **The build, after**                       | The old build cannot read the heads; it shows each document's newest pin it can, read-only: "You are seeing your application as it was before the last update. Later changes are kept." The newer build, back, finds its heads untouched                                 |
| **The data** (the release is abandoned)    | The operator moves the storage's format back and runs `rollbackAll(storage)`: each document's pin is written as its head, cause `rollback`. A document EDITED since its upgrade is skipped and listed — an operator decides those, one by one or forced. Nothing removed |

- A pin is readable by a build when every owner's number in its stamp is
  one the build reads. A document BORN under the newer format has no pin:
  the older build does not open it and says "made with a newer version".
- The pin's reader must be in the packages BEFORE a host keeps
  applications: it cannot be added to a build already in the field.
- No down-migrations (ADR-0017). The older shape is not computed; it is
  still there.
- A patch release never changes the data format (ADR-0017).

### Export and import

"Export application…" downloads `<app>.app.json`: the head, pretty-printed
in a fixed key order, so two exports compare line by line. No history, no
user's own views. It waits for the editing permission. Before the
download a summary says what the file carries — the pages, the roles
named, the addresses its tables load from, any address with a query
string or credentials marked.

"Import application…" takes a file and shows a PLAN before anything is
written: the pages added, replaced, unchanged, removed; what validation
warns about; what the file needs that this host has not (a widget type,
an action, a role); and what the application will do as its viewer
(Security, rule 6).

- Two ways in: **Replace this application**, or **As a new application**.
  Taking single pages out of a file is Import page (ADR-0011).
- An OLDER file goes through the door; a NEWER one, or one naming an
  owner nobody registered, is refused with the reason.
- **One write.** Undoing an import is Restore of the revision before.
- What is stored is the CUT of the merged trees (`appFile`), never the
  file's text: a key no schema knows cannot ride along.

### Security

ADR-0019's trust table, with the rows this record adds:

| Who                         | May                                        | Must not be able to                                                                |
| --------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------------- |
| **An application file**     | be read as data, planned, refused          | do more than a page author could; reach outside its application; run before import |
| **What a browser kept**     | be read as a file is, every time           | be believed because "we wrote it"; be opened in another person's session           |
| **A format stamp**          | say which steps a document still needs     | excuse a document from a rule: the stamp is the document's own claim               |
| **The storage server**      | decide who reads and writes which document | be bypassed: the adapter is a client, the browser never the judge                  |
| **An old revision**         | be restored through today's checks         | bring back what a later rule removed                                               |
| **A migration step** (code) | change its owner's shapes                  | touch another owner's; reach the network, the store, a clock                       |
| **A report**                | say which step, where, what kind           | carry a value from a document                                                      |

The rules:

1. **Limits before anything else** (`APP_LIMITS`, a host may lower them):
   the text (5 MB), the pages (200), the cells of a page and in all, the
   roles and views, a string's length, the JSON's depth (32), a
   condition's depth. The door's and the files' walks stop at the depth
   and report it. The same limits at every `write`.
2. **Names are path segments**, checked by one predicate before any
   reaches `setPath` or a storage key: an application's id, a page's, a
   view's, a role's. A new application's id is given by the storage,
   never taken from a file.
3. **A page writes only what is its own.** A model path in a file is
   under `widgets.` and is neither a path another page holds nor above
   or below one — today's check compares the exact path only
   (`page-import.ts`), so `widgets.orders.table.default.on` passes; it is
   corrected for Import page too. Nothing in a file writes a permission,
   the session or the order of roles; a layer for a role the host does
   not list is dropped, and the plan says so.
4. **Routes stay inside.** A route is kebab-case segments and `:param`,
   relative to the mount — no `..`, no `*`; two pages whose routes
   overlap are refused. No file can take the host's own addresses.
5. **Nothing of a file runs before Import is pressed.** The plan is
   text; names from the file are shown escaped. A live preview would
   fire the file's `load` reactions as the person looking.
6. **What the application will do as its viewer.** Import REFUSES a
   reaction, a write-back or a loader that writes a protected root
   (`app.user`, `app.permissions`, `route` — finding 7's list, built
   with this), and a literal address outside the origin. It SHOWS, new
   ones first and never collapsed: every action called on `load`, every
   other action, every address loaded from, and each address that is
   read from the store when the request is made — which no plan can
   know. One administrator agrees and every later viewer runs it: until
   ADR-0005's `scope` exists this is disclosure, not control.
7. **The stamp excuses nothing.** A removal made for security is a step
   AND an error-level rule of validation in the current format, so a
   document stamped current meets it too. A piece that breaks such a
   rule, or whose step failed, is not rendered and its reactions are not
   bound — whatever lock is in force. A server takes only its own
   format, so a head stamped far ahead to push everybody onto an old pin
   is refused.
8. **A stored document is read as a file is**: the door, the limits,
   validation — whoever wrote it. A head that does not parse, names an
   unknown owner or is ahead of the storage's format is a RECOVERABLE
   problem, never settled silently: the newest readable revision is
   shown read-only with "Restore this version" and "Start over". Start
   over writes a new head, removes nothing, offers the download first.
   Nothing that was never a head is taken up as one.
9. **A restore is a write**: today's door, today's validation, today's
   rule 6.
10. **A browser holds one person's application.** `browserStorage` keys
    by tenant and user from the session and never opens another
    session's. Anybody at that browser profile, an extension or one
    injected script can still read and change it — so a host whose
    server grants roles keeps no SHARED configuration in a browser.
    `by` and `cause` are shown there as unverified. A host's `epoch`
    abandons everything kept, after an incident.
11. **The server is the judge** — its duties are under "In a database".
12. **Steps are code over every document.** Places by owner; batches run
    per tenant, without network, with a time budget a document, and go
    on after a failure.
13. **Export and history disclose.** A file holds every role's layouts
    and addresses, the history what was since removed: both wait for the
    editing permission and the server logs them. A secret that reached a
    revision is removed by an operator's audited PURGE — the one removal
    of a pin.
14. **Not signed.** A signature proves who sent a file, not that it is
    safe, and every check runs either way. A host that distributes
    applications between organisations signs on its server.

What this closes of ADR-0019: finding 5 (rule 3), finding 8 for a host
that uses `openApp` over a storage that compares (the browser's and a
server's), finding 13 (rule 1). What it does not, and what keeps an
application file between administrators of ONE organisation: findings 1,
2, 3, 4, 7, 9, 10, 11 and 12. A backup that carries a user's own views
waits for finding 1: such a file is that finding's carrier.

A hostile corpus beside the frozen formats — a file that writes under
another page's template, routes to `..`, nests a thousand deep, names a
page `__proto__`, stamps `{ "x": 999 }`, sets `app.permissions` on
`load` — that Import and `openApp` must refuse or recover from. Never
edited, grown with every finding.

### In a browser

`browserStorage({ tenant, user, epoch })` keeps whole revisions in
IndexedDB, a transaction a write: the head is compared and the revision
added in one step, in every tab.

- The database's own layout has a version in its NAME: a new layout is a
  new database beside the old, copied forward once and the old kept; an
  adapter that meets a newer layout than its own is read-only.
- Another tab's write arrives over a `BroadcastChannel`; the tab says the
  application changed.
- No room left: the write is `Refused: no-room`, nothing is removed, and
  the bar offers "Download a copy" and "Free space" — which lists the old
  versions it would remove and asks.
- Storage that is not there (some private windows): `memoryStorage`, and
  the bar says "Not kept in this browser".
- Nothing kept and nothing to open: "Import a file".
- **A browser is not a place for years.** Browsers clear a site's storage
  on their own — some after a week without a visit —, people clear it,
  and it is one profile on one machine. `browserStorage` asks for
  persistent storage, the bar says "Kept in this browser only" and asks
  for an export after the first save and every twenty after; a host that
  promises years keeps applications in a database. The browser's adapter
  is for trials, one person's tools and work offline.

### In a database

`httpStorage({ url, fetch })` is a client. The server is the host's. Its
decisions are one pure function it calls,
`decideWrite(head, next, session, format)` in
`@wirework/app-storage/server`, tested by the same `storageContract`; the
rest is the host's own:

- **Who.** The tenant and the user come from the session, never from a
  document's id. A user reads and writes their own views; shared
  documents are written by page authors; moving the format,
  `rollbackAll` and a purge by operators. `by` and `at` are the
  session's and the server's clock.
- **What.** Compare and swap on `base`; the storage's format and no
  other; the limits; per-user quotas and a rate limit; append only.
  History and an old revision are read by authors only.
- **An audit log outside the revision store**: every write, export,
  rollback and purge.
- **Cookie sessions** check the request's origin and a token.
- **It runs the door and validation itself** where its runtime can — the
  engine's functions are pure and run in Node — and refuses a document
  that would not open. A server that cannot is trusting its authors'
  browsers, and says so in its own security notes.
- A server that cuts documents by role for viewers (finding 7) hands the
  whole to an author only, and only a whole read is a `base`.

Two tools made of the same functions, in a script the host owns:
`upgradeAll(storage, { dryRun })` — the report first: how many clean,
each unclean one with its problems, and for each step a SAMPLE of what it
changed, as keys and types, never values — and `rollbackAll`.
`upgradeAll --dry-run` runs before EVERY release, a patch included: a
rule of validation tightened in a patch is found there, not by users.

### How a format change reaches production

| Gate                                 | When           | Stops                                                                  |
| ------------------------------------ | -------------- | ---------------------------------------------------------------------- |
| Contract guard (ADR-0017)            | pull request   | a change that is not additive and has no step                          |
| `checkMigrations` on the corpus      | pull request   | a step that breaks a rule, alters a released output or leaves an error |
| A second person reads the outputs    | pull request   | valid and wrong                                                        |
| Every page of the source             | pull request   | a shipped page left behind (`pages:check`, ADR-0014)                   |
| Stored applications of every format  | pull request   | an application as a storage KEPT it that no longer opens (e2e)         |
| The release before, on today's data  | pull request   | a pin the older build cannot read                                      |
| `upgradeAll --dry-run` on a copy     | before release | data nobody imagined                                                   |
| The pause before the format is moved | release        | everything above missed, on the real data, with nothing written        |
| Not written unless clean             | after          | the document nobody opened during the pause                            |
| The pin                              | after          | the release itself                                                     |

- `checkMigrations({ migrations, registry, layoutEngines }, corpus)`
  (`@wirework/engine/testing`, for hosts too) returns the problems: an
  output that differs from the committed one, a result that does not
  validate, a door that changes something the second time, a settings
  step that does wrong by `{}` or by one key alone, owners' chains that
  differ by order.
- The corpus holds documents a RELEASED build stored — the demo's own,
  and what a host gives with its values scrubbed — not ones a step's
  author wrote for the step.
- "The release before": its built playground is kept as an artifact, and
  a job opens a storage today's build wrote.
- A host with browsers only has no pause and no dry run. Its gates end at
  the pull request; "not written unless clean" and the pin are what it
  has in the field.

When a step shipped wrong:

| What it did                      | Where it is seen             | What was written  | The fix                                                                             |
| -------------------------------- | ---------------------------- | ----------------- | ----------------------------------------------------------------------------------- |
| threw, or made something invalid | the reports during the pause | nothing           | a patch: the step corrected for that input, the document added to the corpus        |
| valid, and wrong                 | the review, the sample       | wrong revisions   | a new step that corrects it; `rollbackAll` for the documents nobody edited since    |
| the whole release is wrong       | the pause, or after          | nothing, or heads | the build goes back: free before the format moved, the pins and `rollbackAll` after |

The second row is the residual risk: it cannot be proven absent. The
second reader, the sample and the pause keep it rare; the pin keeps it
recoverable.

### Operating it

- **What a host watches**, from `onUpgrade` and the storage's refusals:
  opens during a pause, unclean upgrades by step and code, pins shown,
  conflicts, refused writes by code. One unexplained unclean report stops
  the format from being moved.
- **Who decides**: moving the format, moving it back and a forced
  rollback are the operator's, by name in the host's runbook; "Edit
  anyway" and Restore are the document's author's.
- **The runbook** is the table above and the three steps of "Upgrading".

### What the bar says

The words are `@wirework/antd-builder`'s texts (ADR-0026); the headless
packages carry the lock's code.

| State                | Words                                                                                                                                          |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `update-in-progress` | "An update is being finished. Your application works; editing is paused for a short while."                                                    |
| `upgrade-pending`    | "Your application is safe and works. <n> pieces could not be updated, so editing is paused until a fix arrives." What · Download · Edit anyway |
| a pin shown          | "You are seeing your application as it was before the last update. Later changes are kept."                                                    |
| `read-only`          | "Editing is paused by the administrators."                                                                                                     |

### Names and where the code goes

- `@wirework/schema`: `appFileSchema` (`models/app-file.ts`), the
  `EditableTrees` / `SaveTrees` types.
- `@wirework/engine`: `appFile`, `parseAppFile`, `mergeApp`,
  `planAppImport`, `upgradeApp` — pure; `./testing` with
  `checkMigrations`. The door's `problems` and validation's become
  structured (a code, the page, the cell), which the reports and "clean"
  need.
- `@wirework/app-storage`: the port, the adapters, `openApp`,
  `storageContract`, `upgradeAll`, `rollbackAll`; `./server` with
  `decideWrite`.
- `@wirework/builder` / `@wirework/antd-builder`: `useAppExport`,
  `useAppImport`, `useAppHistory`; in the bar's ⋯ menu "Export
  application…", "Import application…", "History…".

Accepted, this record rewrites four things in ADR-0017: the floor (kept
while a browser holds data); "Data this version cannot read" (a pin is
shown where there is one); "written back with the next save" (the format
is moved by an operator); and the frozen step with its committed outputs.

### How it is tested

- `storageContract` against every adapter, failures injected;
  `checkMigrations`; the frozen and the hostile corpus.
- Scenarios a tester reads and writes, one each: an application kept
  under format N opens as it was left; an update in progress pauses
  editing and stores nothing; an unclean upgrade shows the application,
  locks editing and stores nothing; after the fix it upgrades from the
  original; a build rolled back shows the application as before, and
  says so; the newer build, back, finds what it saved; two tabs change
  different pages and both are kept; two tabs change one page and the
  second is asked; a tab of an older build cannot save and offers its
  changes; a browser with no room refuses the save and removes nothing;
  Restore writes a new version and the old one stays; a version today's
  checks refuse is not restored; Import shows its plan before anything
  changes; each hostile file is refused with its reason.

### Phases

1. **The file.** The schema, `appFile` / `planAppImport`, the limits and
   rules 1–6 (with rule 3's correction of Import page and the protected
   roots), Export and Import application. Useful alone: an application
   moves between environments, and an export is a backup.
2. **Kept safely** — one release, because its readers cannot follow
   later: `@wirework/app-storage` with memory and the browser, `openApp`,
   the conflict by pages, History and Restore; `upgradeApp`, the
   storage's format and the pause, clean-or-not-written, the pins and
   their reader, the locks; structured problems, `checkMigrations` with
   committed outputs, `pnpm migration:new`, ADR-0017's contract guard
   and ADR-0014's `pages:check`; the demo keeps its application in the
   browser.
3. **The database.** `httpStorage`, `decideWrite`, a reference server in
   the demo, `upgradeAll`, `rollbackAll`, the audit log.

### Not built, and not in this record

- Everything above.
- A backup with a user's own views (after ADR-0019's finding 1).
- An application that began as the host's own pages: per page and by
  equality alone, a page nobody changed takes the shipped one, a changed
  page stays and offers "Reset to shipped". A record of its own.
- Draft and published as two pointers at revisions.
- Named versions; old addresses kept as redirects; pages loaded one at a
  time from a server.
- Documents generated from each format's frozen schemas, run through the
  door — a proof wider than the corpus.

### For the owner to decide

1. **The pause.** Editing stops for users of the new build until the
   operator moves the format (proposed; seconds for a host that
   rehearsed) — or a user's own views are written at once, and a build
   rolled back shows those users their views read-only.
2. **The browser's storage**: IndexedDB (proposed: no 5 MB ceiling shared
   with everything else, a real transaction, out of reach of a table's
   `columnStateKey`) — against local storage, the simplest choice,
   which fits a head and one pin of a small application.
3. **Who may Restore, Import and "Edit anyway"**: the editing permission
   (proposed), or a permission of its own.
4. **ADR-0019 first**: findings 5, 7's protected roots and 13 come with
   phase 1 (proposed); finding 1 before any file carries a user's views.
5. **The floor**: kept forever (proposed), against ADR-0017's 24 months.
6. **How much history** a browser and the reference server keep beyond
   the head and the pins: twenty revisions (proposed), or by age.
7. **The server runs validation**: required of every host, or of hosts on
   Node only (proposed).

## 4. Options weighed

### Where an application is kept

| Option                                       | Verdict                                                                                                                                                                                                          |
| -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. `SaveTrees` as it is, the host's business | Every host invents revisions, the compare and the rollback, or — likelier — does not. Finding 8 stays open.                                                                                                      |
| B. One document, whole revisions (chosen)    | The file and the stored thing are one shape; one write is the commit; nothing to prune by reference. Costs bytes, which IndexedDB and a database have. An adapter may share unchanged pages as its own economy.  |
| C. A manifest naming a revision a page       | Cheaper history, and with it page heads that conflict with saves nobody finished, a prune that races a writer, and a snapshot that must be kept of one format by rule. Its only reason was a 5 MB local storage. |
| D. A log of operations, replayed             | Every operation's shape becomes a stored format of its own, forever; opening replays years.                                                                                                                      |
| E. Merged automatically (a CRDT)             | Merging two layouts is where bugs live, and editing together is out of scope. Equality of whole pages, then a question.                                                                                          |

### How an upgrade is made safe

| Option                                         | Verdict                                                                                                                                                                                                        |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Written at once by whoever opens it            | During a rollout the first new build to open a shared application locks every older build out of it — the gate causing the damage it was to limit. Right only where the person is the operator: a browser.     |
| The operator moves the format (chosen)         | The pause is a rehearsal on the real data with nothing written, a rollback before it is free, and a server that takes one format cannot be pushed ahead by a forged stamp. Costs editing during the pause.     |
| Down-migrations                                | Refused in ADR-0017: lossy, and every step twice. The pin gives the older build its data without computing it. A rename alone could be undone for `rollbackAll`'s skipped documents; not worth a second chain. |
| Read the new format, keep writing the old      | With ONE shape in memory it is a down-migration at every save.                                                                                                                                                 |
| "Clean" by a list of errors kept with the data | The list is the document's own claim, validation's sentences change, and a widget removed on purpose would lock an application no patch could unlock. Clean looks only at what the steps changed.              |
| Write forward whatever happened                | What ADR-0017 does alone: a step's failure becomes the stored truth. Kept as a person's choice, "Edit anyway".                                                                                                 |
| A backup file before every upgrade             | Nobody presses it. The pin is that backup, taken every time.                                                                                                                                                   |
| Drop steps past a floor                        | Right for a database with a batch; for a browser it deletes a returning user's work.                                                                                                                           |

### The file

- **An archive of folders**: not pasteable, not one diff, a second
  format. `pageFolder` already splits a page for the source.
- **A digest in the file**: refuses a file edited by hand, which a
  developer and an agent (ADR-0014) do on purpose.
- **A live preview**: runs the file's reactions before anybody agreed.
- **Taking some pages of a file**: Import page does it for one, with
  checks that are per page; shared templates between a taken and an
  untaken page have no safe answer.
- **The menu as data in the document**: a second thing to migrate,
  import and secure, for what the host's code and each page's `route`
  already say.

### Risks accepted

- **A pause and a lock are bugs to the person who meets them.** They are
  chosen over a wrong document nobody notices.
- **The port is one more thing to implement** for a host with a
  database: five calls, a decision function given, and a suite that says
  when they are right.
- **History is disclosure**, behind the editing permission and an
  operator's purge.
- **A browser can lose everything** whatever is built here; the bar says
  so and a database is the answer.
- **Valid and wrong** cannot be proven absent, only made rare and
  recoverable.
