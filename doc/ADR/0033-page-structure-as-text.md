# ADR-0033: The page's structure as text — what "Edit layout" opens on

- **Status:** Proposed — built, waiting for the owner's review
- **Deciders:** the product owner

## 1. Decision

"Edit layout" opens on the page's current STRUCTURE: the shown layout as
JSON, in a CodeMirror editor where the page was. It is read, copied and
changed there. **Edit by drag and drop** shows the page itself, to drag and
resize in as before; **Edit as text** leads to the text again. **Discard**
and **Save changes** are the edit's own. A text the page cannot take says why
and is not saved. The editor's code is loaded when it is first shown.

## 2. Problem

**Goal.** Somebody who customizes a page sees what the page is made of now
— which widgets, in which cells, how wide and how tall — and takes it with
them in one press: to a colleague, into a ticket, to an AI assistant. A
change that is quicker to type than to drag is typed.

**Context.** The layout of a page is JSON, and until now a person saw it
only by the way of a file: Share as a file for one view, Export full page
for an administrator. Both open a box to read, and what was changed in the
text came back through another dialog, Import, which makes a new view or
replaces the whole page. To set three widths, that is a long way round.

**Scope.**

- In: the layout shown — the page's, or the one inside a container — as
  text to read, copy and change; the way between the text and the page;
  what is checked before a text is taken.
- Not in: the widgets' own settings, data and reactions, which the widget
  editor changes and the page file carries (ADR-0011); completion or help
  while typing; a comparison with what was saved.

**Acceptance criteria.**

- Edit layout shows the structure of what is on the screen, at once.
- One press copies the whole text; one press, on a button that says so,
  leads to the page to drag and drop in.
- What was changed in the text is then on the page, and is one of the unsaved
  changes the banner counts.
- Discard leaves the page as it was, and asks first.
- A text the page cannot take is never saved, and says what is wrong.
- Nobody can do more through the text than they could without it.
- A page nobody customizes downloads nothing more.

## 3. Details

### What the text is

The template of the SHOWN layout as its engine validated it, two spaces
deep: `engine`, and the cells with their ids, widgets, models, templates and
places. Inside a container ("Edit content", ADR-0009) it is the layout in
that container. The changes of the open edit are in it. While nobody has
changed the text it follows the page.

### The text belongs to the edit

There is one edit session, `usePageEditing`'s, and the text is a part of it:

- A changed text is ONE unsaved change, however much was typed. The banner
  counts it, and everything that asks before changes are lost — another
  view, another audience, the menu, "Sign in as", a reload — asks for it too.
- Edit by drag and drop makes it a change of the session like a drag: the
  shown layout replaced whole (`replaceLayoutOp`). So what somebody else
  changes on the page between that press and Save is replaced too; while the
  text is still open, it is noticed (`page-changed`, below).
- Save commits it with the others. It goes where the edit target says
  (ADR-0003, ADR-0012): the shared page, the role's own view, or the
  person's own.
- Save as a new view takes it along, and so does Share: what is copied is
  the view the session's trees show, with the text's change in them.
- A text that says the same in other spacing is no change.
- The end of the edit is the end of the text — also when the next edit
  begins at once, as it does after a layout engine is chosen.

A cell left out of the text goes as a removed cell does: with its entry in
an overlay, with the builder's own templates on the shared page. A cell
under another id is another cell: the settings kept for the old id go. An
engine that places its cells in a part of its own — FlexLayout's `model`,
css-grid's `areas` — wants the cell taken out of both, and says so.

### What is checked

On every change of the text, in this order (`readStructure`; the reasons are
codes, `StructureProblem`, and the bar says them in words):

1. `page-changed` — the page is another one than the text was begun on. The
   text replaces the whole layout, so it would undo what came since; Copy
   still takes it.
2. `not-json` — it is no JSON; the parser says where.
3. `invalid-layout` — the layout engine refuses it, or nobody registered it.
4. `other-engine` — it names another engine than the page's. There is no
   conversion between engines.
5. `unknown-key` — a word the layout has no place for, `class` for
   `classes`: the engine's schema would leave it out without a word.
6. `foreign-cell` — in a person's OWN view: a cell this layout does not have
   in any view, by its id, widget, model and template together.
7. `invalid-layout` again — the engine finds fault with it: a tab without a
   cell, a cell without a place. Import refuses the same. FlexLayout also
   says when its library cannot show the document at all.
8. `broken-cell` — a cell would show a problem in place of its widget: a
   widget nobody registered, a template that is not there, an id twice.

A fault or a broken cell that was there before may stay.

While there is a problem, Save is locked and the reason stands under it. Edit
by drag and drop asks before it drops the text.

### Security

A person's own view may name any widget over any template of the
application: that is ADR-0019's finding 1, which is open, and Import of a
view is a way to it. The text must not be a shorter one. So for a person's
own view it takes the cells of the layout it shows and no others — moved,
resized, left out, put back. The id belongs to a cell: a role's settings and
the template a role was given for it are found by it, and another id would
shed them. This is the rule ADR-0019 proposes for overlays, kept here at the
text alone; it does not close the finding. A role's view and the
shared page are not held to it: whoever edits those may place widgets.

### On the screen

- The banner holds the buttons, so there is one Discard and one Save:
  **Copy** (`page-structure-copy`) and **Edit by drag and drop**
  (`page-structure-back`) while the text is shown, **Edit as text**
  (`page-structure-show`) while the page is. Edit by drag and drop is outlined
  in the theme's accent: it is seen before Copy and Discard, and Save stays
  the one filled button. The keyboard's focus stays with the banner when the
  two change places. Tab leaves the editor, as it leaves any field.
- The page stays mounted under the text, unseen and inert, as wide as it
  was: its widgets ask for nothing again on the way back, and a form half
  filled in is kept. So what a host shows beside the page — the form that
  adds a widget, the widget editor — goes into `PageStructure` with it.
- "Edit content" of a container and the edit that goes on after a widget is
  added open on the page, not on the text: the person is at work in it.

### The editor

CodeMirror 6, its own packages and no wrapper: line numbers, folding,
search, undo, JSON's colours. `structure-editor.tsx` is loaded by
`PageStructure` with the adapter's `lazyComponent`, so it is a chunk of its
own; `pnpm check:bundle` fails when it gets into the entry.

### Packages

- `@wirework/builder`: `usePageStructure` (given what `usePageEditing`
  returns), `readStructure`, `structureText`, `replaceLayoutOp`.
- `@wirework/antd-builder`: `PageStructure` around the page, the
  `structure` prop of `CustomizeBar`. A host that gives neither keeps an
  Edit layout that opens on the page.
- `@wirework/engine`: `cellProblemMessage`, the boot report's words for a
  cell's problem.

Tested by `use-page-structure.test.tsx`, two stories
(`page-structure.stories.tsx`) and `e2e/features/page-structure.feature`.

### For the owner to decide

1. Whether everybody who may edit starts on the text, or administrators
   only: ADR-0026 is for any user, and JSON is not what most of them expect
   to see first. **Decided by the owner on 26 December 2026:** everybody
   starts on the text, and drag and drop is one clearly named button away —
   Edit by drag and drop.
2. Whether the text should hold the widgets' settings too. Open. Built: the
   layout alone.

## 4. Options weighed

| Question                        | Options                                                     | Chosen, and why                                                                                                                             |
| ------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| What the text holds             | The shown layout; the whole page file                       | The layout: it is what the edit changes, for whoever it is changed for. The page file is the shared page's alone and has Export and Import. |
| Where it stands                 | A dialog; beside the page; in the page's place              | In its place: it is what the edit opens on, and it needs the width. A dialog over the page would be a second Share.                         |
| When a change reaches the page  | On every key; a button of its own; leaving the text or Save | Leaving the text or Save. A page redrawn at every key shows half-typed layouts and loads their data; a third button is one more to explain. |
| Discard                         | One for the text and one for the edit; the edit's alone     | The edit's alone. Two buttons of one name side by side, doing different things, lose somebody's work.                                       |
| What an own view may hold       | Whatever the engine takes, as Import does; the page's cells | The page's cells: a text field is a shorter way to ADR-0019's finding 1 than a file.                                                        |
| The editor                      | A plain text area; CodeMirror; Monaco                       | CodeMirror: folding, search and colours for a layout of hundreds of lines, at a fraction of Monaco's size and without its workers.          |
| The page while the text is seen | Taken away; kept, unseen                                    | Kept: taken away, every widget would ask the server again on the way back.                                                                  |
