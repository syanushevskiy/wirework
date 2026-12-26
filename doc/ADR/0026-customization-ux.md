# ADR-0026: Customizing a page — one bar, plain words, nothing lost without asking

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

Everything a person does to a page's layout is in ONE bar above the page,
read left to right as a sentence:

> **View** [Compact ▾] `Shared` [⋯] · · · **Customizing for** [Only me ▾] · react-grid-layout · [✎ Edit layout]

While the layout is edited, a banner under the bar says what is edited, for
whom and how many changes are unsaved, with **Discard** and **Save
changes**. A view's actions — save a copy, rename, share, import, delete —
are ONE menu behind three dots beside the list and open DIALOGS; the page
as a file — export and import — is that menu's **Admin** submenu. What succeeded is confirmed in a toast;
nothing is thrown away without asking; an action that cannot be used says
why under its name. The words are plain: a view is **Shared**, **Personal**
or a **role's**; the page is customized for **Only me**, **Everyone** or a
**role**. The antd package's four components (`PageToolbar`, `PageViews`,
`PageExport`, `PageImport`) are replaced by one, `CustomizeBar`; the
headless hooks keep their logic and gain two facts.

## 2. Problem

**Goal.** Any user — not only the person who built the application —
adjusts a page to their work and trusts what happens. They see what they
are changing, and for whom. Nothing is thrown away without a question.
Every action is confirmed.

**Context.** Letting people adjust pages is what makes Wirework
different. It was also the part that felt least finished: it worked, but
it looked like a tool for developers. It used our internal words ("user
overlay", "prebuilt"), showed about fifteen controls in four rows, lost
unsaved changes without a warning, and never said that something had
succeeded.

People who are not sure what a button will do to everybody's page do not
press it. So the feature is not used — or it is used once, somebody
loses their work, and they never trust it again.

**Scope.**

- In: choosing a layout of a page (a "view"); saving, renaming, sharing,
  importing and deleting one; choosing whether a change is for me, for
  everybody or for a role; editing the layout; exporting and importing a
  whole page; adding a widget.
- Not in: how views and personal changes are stored — that stays as it
  is; the form for one widget's settings.

**Acceptance criteria.**

- Everything about a page's layout is in one bar, in everyday words.
- One control answers "who am I changing this page for?": only me,
  everyone, or a role.
- While the layout is edited, the page says what is being edited, for
  whom, and how many changes are not saved yet.
- Anything that would throw unsaved changes away asks first.
- Every success is confirmed with a short message.
- A control that cannot be used says why, in sight and for screen
  readers.
- Dialogs open over the page instead of pushing it down.
- Everything works with the keyboard.

What a UX review of the existing controls found:

- **Four rows of raw controls.** The toolbar, the views row, Export and
  Import each stood on their own, about fifteen controls in all, every one
  visible at once, none more important than another.
- **The engine's words on the screen.** "user overlay" (a checkbox),
  "prebuilt", "mine", "edits → me", "engine". A person does not know what
  an overlay is; they know whether they change the page for themselves or
  for everybody.
- **Two controls for one question.** The overlay switch and the role choice
  together decided where edits go — and their combinations had to be read
  off a third element, the "edits →" tag.
- **Panels that push the page down.** Save as, Rename, Share, Import,
  Export and Import page opened an inline card under their row; several
  could be open at once.
- **Changes lost without a word.** Choosing another view or turning the
  overlay off while editing ended the session and dropped its changes.
- **Silence.** Nothing said that a save succeeded, a view was deleted or a
  file was copied.
- **Locks explained in native tooltips** — a `title` that appears after a
  second's hover and that a keyboard never reaches.

## 3. Details

### The panel

The review was made by a panel of five: an interaction designer (the flow
and its states), an information architect (what is grouped with what), a
content designer (every word), an accessibility specialist (keyboard,
screen reader, focus) and a visual designer (hierarchy, density, colour).
Its rules:

1. **One question, one control.** Who the page is for is one list.
2. **Say it as the person would.** No engine word on the screen.
3. **One primary action at a time.** Edit layout; while editing, Save.
4. **Show the state, not the switch.** The banner says what is edited, for
   whom, and how much is unsaved.
5. **Destructive means asked.** Discarding changes, deleting a view and
   replacing the shared page each ask, name what is lost and offer the safe
   way out first.
6. **Every success is said once.** A toast, gone in seconds.
7. **A locked control says why, in a sentence, where the eye already is.**

### The bar (`CustomizeBar`)

- **View**: the list of views (antd `Select`, searchable, grouped
  "Shared views", "Role views", "Your views", each with its kind as a
  coloured chip — grey Shared, purple role, blue Personal), the shown
  view's chip beside it (`page-view-kind`), and **⋯** (`view-actions` — three
  dots and no word; "More actions" to a screen reader): Save as a new
  view…, Rename…, Share as a file…, Import a view…, Delete view…, and under
  a line the submenu **Admin** (`view-admin`): Export full page…, Import
  full page… — what is done with the page itself, one level down, because
  it is not what a person does with a view and not for everybody. The
  submenu opens under the pointer, antd's way (opened by a press it is not
  closed with the menu: antd leaves its list on the screen alone). THE
  SUBMENU IS AN ADMINISTRATOR'S ONLY, and who that is is the HOST's to say:
  the bar knows no roles and shows the submenu to whoever it is given
  `exporting` / `importing` for — a host leaves them out for everybody
  else, and their menu has no "Admin" at all. The playground gives them to
  a session that holds the `admin` role and on the builder's own page.
  Leaving the submenu out is presentation, as every role rule in the
  browser is (ADR-0012, ADR-0019): what may replace the shared page is the
  server's to refuse. An administrator without the editing permission still
  sees the two actions, locked, each with its reason. A locked
  action is greyed and its reason is a line under it (`<action>-reason`).
  While the page is customized for everyone the list is locked and says why
  in a tip (`data-reason`).
- **Customizing for** (`edit-audience`, wrapper `edit-target` with
  `data-audience`): Only me, Everyone, and every role the host lists, each
  with a line saying what it means ("Your own layout — nobody else sees
  it"; "The shared page everybody starts from"; "Everybody who has the role
  admin"). "Only me" while there is nothing to personalise is greyed with
  the reason. **Add a role…** is a field at the foot of the list.
- **Layout engine**: a choice while the layout is empty ("Layout"), then a
  quiet fact (`engine`).
- **Edit layout** (`page-edit`), primary — with a host that gives the bar
  `structure`, it opens on the page's structure as text, drag and drop on the
  page itself one press away (ADR-0033); locked, its reason is IN SIGHT
  beside it (`edit-lock-reason`, the button's `aria-describedby`).
- A bar given no views has no view menu: the page's file is then a **⋯** of
  the bar's own (`page-actions`), each action with its reason when locked.
- The bar says its mode as `data-mode` (`view` / `editing`) on
  `layout-toolbar`.

### The banner

`edit-banner`, a region named "Editing the layout": "**Editing “default”**
`Shared` · seen by Only me", then "No changes yet" or "3 unsaved changes"
(`pending-changes`, polite live region), then **Discard** (`page-cancel`)
and **Done** / **Save changes** (`page-save`) — Done while nothing changed —
and, when the view is not the audience's own, a line of its own: "Saving
keeps your changes as a new view of its own" (`edit-banner-note`). Before
Discard stand the ways between the page and its structure as text: **Copy**
and **Edit by drag and drop** while the text is shown, **Edit as text** while
the page is (ADR-0033).

### The dialogs

antd `Modal`s: focus moves in, Escape and Cancel close, Enter submits the
name. A refusal is said under the field (`view-problem`) and the field is
marked invalid; the dialog stays for another try.

- **Save as a new view** — the name offered is the shown view's with
  `-copy`, focused; under it "Saved for: Only me" (`view-audience`): where
  the copy goes is no longer a guess.
- **Rename the view** — the name, focused.
- **Share “default”** — what the file is for, the file's text, **Copy**
  (`view-copy`, a toast "Copied to the clipboard") and **Download**
  (`view-download`, `<page>.<view>.view.json`).
- **Import a view** — a drop zone (`view-drop`) or the text pasted
  (`view-json`), an optional name.
- **Delete the view “x”?** — "The page goes back to its default view. This
  cannot be undone." **Keep it** / **Delete view** (danger).
- **Export the page** — the file, **Copy**, **Download <page>.page.json**.
- **Import a page file** — a drop zone (`page-import-choose`) or the text;
  what the file holds BEFORE anything changes (`page-import-summary`); the
  button says what it does: **Replace the shared page** (danger), offered
  only for a file that would go in.

### The keyboard and a screen reader

- Edit layout goes away when pressed: the focus moves to the banner (a
  region that takes it, `tabIndex=-1`), and back to Edit layout after Save
  or Discard — never to the top of the page.
- A locked control's reason is IN SIGHT: beside Edit layout (`edit-lock-reason`,
  its `aria-describedby`), under a menu action, in the audience list's
  option. A disabled control takes no focus, so a tip alone is never read.
  The view list's reason is also a visually hidden description.
- The audience list's options are plain words — what a screen reader
  reads —, the line under each is drawn beside them.
- Quiet text that means something — a hint, a count, a reason — is the
  theme's secondary colour (about 5.7:1 on white), never the description
  grey under AA; the count of unsaved changes is full text colour.
- Every id is `useId()`'s: two bars on one page do not share one.

### Who may only look

A person without the editing permission is not "customizing": the list's
label is **Showing as** — they still choose to see the page as everyone or
a role sees it.

### Nothing lost without asking

An action that ends an edit — another view, another audience, Discard,
Import a view, Import a page file — asks first when changes are unsaved:
"Discard 3 unsaved changes?" — **Keep editing** / **Discard changes**
(danger). Delete view says in its own question that the open edit's changes
go with it. With no changes nothing is asked. What ends an edit from
OUTSIDE the bar asks the same question through `useDiscardGuard`, which the
package exports: the playground asks before "Sign in as" and holds its
router's navigation away (`useBlocker`) until the person answers; a reload
or a closed tab gets the browser's own question (`beforeunload`).

The banner says when saving makes a COPY: editing a view that is not the
audience's own — the team's "default" for "Only me" — Save keeps the
changes as a new view, and the banner says so before it happens.

### Adding a widget

Adding a widget is part of the same work, and the review found the same
faults there: an "Add widget" button beside the search before anything was
chosen, disabled without a word of why; widgets named by their types
(`antd-infinite-table`); "Selected: antd-label" as code; one long column of
engine words ("input: text *", "Emits"). Now `WidgetBuilder` is one card,
"Add a widget", read top to bottom:

- **1 · Choose a widget** — the catalog, searched or shown whole; each card
  a live preview under the widget's name in plain words (`widgetTitle`:
  "Infinite table"), its type quieter under it, its accessible name both
  ("Infinite table — antd-infinite-table").
- **2 · Set it up** — the chosen widget as a card (`widget-selected`: its
  preview, its name, its type, its kind, what it does) with **Change**
  (`widget-change`), then the form in plain sections, easiest first:
  **Settings**, **Data it reads** (a line says a suggested place is filled
  in), **What happens when it…**, **Show when**.
- **Add to page** (`add-widget`) at the foot, after the form; while it
  cannot be pressed the line beside it says what is still needed
  (`add-widget-missing`: "Choose a widget first." or "Still needed: the
  setting “text”, what happens on “refresh”"). An added widget is a toast,
  "Added “Label” to the page"; the card starts over.
- A lock is an alert at the top in words (`add-widget-locked`), the
  overlay's lock in the bar's words: "choose “Everyone” under Customizing
  for".

- **2 · Set it up** is there before a choice too: a quiet line says the
  widget's needs are asked there once one is chosen.
- The card's title and the steps' are HEADINGS (levels 4 and 5); the "still
  needed" line is always mounted (a polite live region, so a change of it is
  announced) and is Add's `aria-describedby` — a disabled button takes no
  focus. A catalog card's accessible name is "Title — type", its description
  its `aria-describedby`.
- **A pick closes the catalog at once** — the list is gone and the chosen
  widget's card (step 2) takes the keyboard's focus. The focus the picked
  card held does not keep the list open: a list left standing is between
  the choice and its form, and one that closes later — when the focus moves
  — shifts the form under the pointer between a press and its release, so
  the first click on the form was lost.
- **Change** opens the whole catalog, whatever was typed; a pick clears the
  search, so a query left behind never holds the catalog open over the form.
  Picking a widget again — the same one too — starts its form over: a
  removed widget may have freed a name, and the suggested paths are worked
  out anew.
- The **widget editor** says the same: "Still needed: …"
  (`widget-save-missing`, Save's description), and its title names the
  widget in plain words.

The hooks gained `useWidgetForm`'s `missing` (each gap by kind — `setting`,
`items`, `input`, `reaction`, `action`, `condition` — and name, in the order
the form shows them; `valid` is `missing` empty), `useWidgetSearch`'s
`browse`, `add` saying whether it added, and a `titleOf` the UI gives — the
headless package makes no words: the type itself unless told. The words are
antd-builder's `widget-words.ts`: `widgetTitle` ("Infinite table"),
`gapText` and `stillNeeded`, said in the form's own section words ("where
“value” comes from (Data it reads)"). `add-widget.feature` (nine scenarios)
proves it.

### What the hooks gained

The logic stays in `@wirework/builder`:

- `usePageToolbar` returns `audience: { value, options, choose }`. `Audience`
  is `me`, `everyone` or `role:<name>`; `choose` maps it onto the host's
  existing `onToggleOverlay` and `onSelectRole` (me: overlay on; everyone:
  no role, overlay off; a role: that role). `audienceOf(target)` names a
  target.
- `usePageViews` returns `done: { kind, name, seq }`, the last action that
  succeeded, and `page`.

What is the screen's — toasts, the questions, the clipboard, reading a
dropped file, the keyboard's place — is `useCustomizeUi` in the antd
package; its `useDiscardGuard` is exported. Every word is in
`customize-texts.ts` (`DEFAULT_CUSTOMIZE_TEXTS`), which a host overrides
through `texts` — the `labels` one by one.

### How it is proven

- `customize.feature` (nineteen scenarios): the bar's words and what each
  audience means, the one menu behind three dots with the page's file under
  "Admin", the banner — its counts, the copy it warns of, the
  keyboard's place —, Discard / another audience / another view / Import a
  view / Delete / the menu / "Sign in as" asking before changes are lost,
  the toasts, Delete asking, Save as saying for whom, Enter and Escape in a
  dialog, a shared view's file name, a locked action's reason, "Showing as"
  for somebody who may not edit, a refused name, Import page saying what the
  file holds before its destructive button is offered.
- The scenarios that used the old controls drive the new ones through
  `e2e/support/customize.ts` (`viewAction`, `pageAction`, `lockedAction`,
  `chooseAudience`, `discardingChanges`), their words now the bar's
  ("Shared", "Personal", "Role: admin", "Only me", "Everyone").
- Five stories (`customize-bar.stories.tsx`) and the hooks' unit tests.

### Not built

- **Undo** after a delete, instead of the question. It needs the trees'
  history; a question is enough while there is none.
- **Per-view actions in the list** (a ⋯ on every line): the hook acts on the
  shown view only.
- **A preview of a view before choosing it.**

## 4. Options weighed

| Option                                               | Verdict                                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| A. Keep the four rows, reword them                   | Declined. The words improve; the fifteen equal controls, the inline panels and the silent loss stay.                |
| B. A side drawer "Customize" holding everything      | Declined. The view and the audience are what a person checks at a glance; behind a drawer they are invisible.       |
| C. One bar, menus for the actions, dialogs, a banner | Chosen. The two facts that matter in sight; the rest one click away; the edit's state impossible to miss.           |
| D. The overlay and the role kept as two controls     | Declined. One question — who is this for — answered by one list.                                                    |
| E. Inline panels kept, made prettier                 | Declined. They push the page, can stack, and trap neither focus nor Escape.                                         |
| F. Undo instead of confirmations                     | Declined for now. It needs a history the trees do not keep; a question is honest about what is lost.                |
| G. The confirmations in the headless hooks           | Declined. Asking is the screen's business: the hooks stay the same for a host whose design system asks differently. |
| H. Two menus: "Actions" for the view, ⋯ for the page | Declined after use. Two buttons that both open a list of actions; one ⋯, the page's file a level down under Admin.  |
| I. The catalog open until the focus leaves it        | Declined after use. The list stood between a choice and its form, and closing late moved the form under a click.    |
