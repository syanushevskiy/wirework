# ADR-0006: Page views — the team's prebuilt layouts and the user's own, chosen from a list, shared as JSON

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Decision

A VIEW is a page template. Its kind — prebuilt or the user's own — is WHERE
it lives in the trees, never a stored flag. One labelled list chooses a view
(no permission needed); Save as, Rename, Delete and Import need `editPages`
and write where the edit target says. A view is shared as a versioned JSON
file. A view also holds the layouts inside its containers, and its file
carries them: what a user changed inside a card or a tab is exported and
imported with the page's layout. All built.

## 2. Problem

**Goal.** The same page is used by people doing different jobs. The team
offers a few ready-made layouts of a page, each person can make their
own, and a good layout is easy to send to a colleague.

**Context.** A page has one layout made by the team, and a user can
rearrange it for themselves. In real use that is not enough. An analyst
wants the table big; a manager wants the summary first. And when
somebody finds a layout that works, they want the whole team to have it
— which today means asking a developer. The data model can already hold
several named layouts of a page. What is missing is the buttons and a
file.

**Scope.**

- In: several layouts ("views") of a page — the team's and a person's
  own; one list to choose from; save as, rename, delete; a view as a
  file to send and to import.
- Not in: remembering a person's views after the browser is reloaded (a
  separate story, WW-19); where files are kept — the application
  decides.

**Acceptance criteria.**

- A user switches views with one click, from one list. No special
  permission is needed.
- The list shows for each view whether it is the team's or the user's
  own.
- Saving, renaming, deleting and importing a view need the editing
  permission.
- A view sent to a colleague as text and imported by them looks the
  same — the cards and tabs inside it too, where the sender rearranged
  them.
- A file that is not a view, or is a view of another page, is refused
  with a clear reason.

## 3. Details

### What a view is

| Kind   | Lives at                                       | Who writes it                                   | Shown in the list as |
| ------ | ---------------------------------------------- | ----------------------------------------------- | -------------------- |
| `base` | `viewModels.pages.<page>.<name>`               | configuration; the builder with the overlay OFF | _prebuilt_           |
| `user` | `userViewModels.pages.<page>.templates.<name>` | the user, with the overlay ON                   | _mine_               |

The page shows the view named by `userViewModels.pages.<page>.view`, else
`default` — the fallback `resolvePage` has. There is no `kind` field in the
data.

A user template with a base template's name SHADOWS it (`pageTemplates`:
same name, the user's wins). So a name a prebuilt view has is refused for a
user view, and the other way round.

### The controls

- **Choosing** a view writes the overlay's `view`. It needs no permission:
  it is a preference.
- **Save as, Rename, Delete, Share, Import** open a panel above the page
  (for the name or the JSON). Creating, renaming, deleting and importing
  need `editPages`, like Edit page.
- **Writes follow the edit target** the toolbar shows: with the overlay on,
  Save as and Import make a user view; with it off, a prebuilt one.
- The host's `save` is the one persistence seam.

### Where edits go

With the overlay on, a page-template op edits what the user SEES. A user
view is edited in place. A prebuilt view is copied first: the copy is named
"my-own" — or the first free "my-own-2", "my-own-3", … — and selected as the
view. With the overlay off, ops rewrite the base template.

### The file

```json
{
  "kind": "wirework-page-view",
  "version": 1,
  "page": "settings",
  "name": "compact",
  "template": { "engine": "react-grid-layout", "cells": [ … ] },
  "cells": {
    "card-profile": {
      "settings": { "default": { "content": { "engine": "flex-rows", "rows": [ … ] } } }
    }
  }
}
```

The file is versioned and carries its own kind marker, so a pasted widget
template or other JSON is refused by shape. `exportPageView` writes it.
`parsePageViewFile` reads it back and reports one of: not a view file
(unparsable, wrong kind or version, missing fields); for another page; a
template the registered engine refuses (the engine's own validator); a name
that is empty, contains a dot or is taken. The name may be given on import,
overriding the file's.

`template` is the page's layout. `cells` are the layouts INSIDE the view's
containers, where the view has its own: by the container's key (`card-1`,
`card-1/card-2`, `tabs-1/tabs.0.content/card-2`), each the container's
setting that holds the layout — the shape the overlay keeps them in
(`viewCells.<view>`, below). A view with none of its own has no `cells`:
its containers show the page's. The field is optional, so the envelope
stays version 1 and a file written before it reads as it did.

- **Share** writes what is on screen: the view's layout and, of what the
  layers hold for that view, the layouts inside its containers
  (`viewLayoutCells`, engine `view-layouts.ts`). Nothing else an overlay
  holds goes into the file — no setting of a widget, no chosen template.
- **Import** takes the file as somebody else's (ADR-0019). `cells` are
  read by shape first (the overlay's own schema: `inputs`, `on` and `when`
  are refused there). Then every entry is found by its key in the view's
  own layouts and narrowed to what its widget's definition says holds a
  layout (`contains`). A file is REFUSED when an entry of a cell the view
  has carries anything beside a layout (a widget template chosen, another
  setting, an entry for a widget that is no container), or a layout its
  engine does not accept. An entry whose key names no cell of the view is
  left out: nothing would read it. The layouts are kept as their engines
  validated them, as the page's is.
- **For everyone.** A prebuilt view has no layouts of its own inside
  containers (below), so a file that carries some is not imported while
  customizing for everyone: the dialog names the containers and says to
  choose "Only me" or a role. Nothing is dropped in silence.
- A file of an older data format is brought forward whole, its `cells`
  with its template, through the same door.

A layout inside a container places cells as the page's layout does, so
ADR-0019's first finding (a layout places any widget over any template)
applies to it exactly as to `template`: the file opens no new way in, and
closes none.

### A view holds the layouts inside its containers

One view is the page's layout AND the layouts inside its cards.

- The overlay's page entry holds `viewCells.<view>.<cell key>` — a cell
  entry as in `cells`, read ON TOP of `cells` while that view shows
  (`viewLayers`, engine `layers.ts`). The projection has the overlays' own
  shape, so resolution, the layouts inside containers (`innerOverlays`) and
  validation read it unchanged. `resolvePage` and `PageView` project by the
  plan's view, validation by each template's name, the builder by the
  page's shown view (`shownView` / `shownLayers`). A `viewCells` entry for a
  view nobody has is a warning.
- An edit inside a container, made in an overlay's view, lands in the
  overlay's OWN view of the page, as a page edit does. A prebuilt view is
  copied first ("my-own", or a role's own name), and what the layers hold
  for the shown view comes along (`foldViewCells`). The layout is written as
  the container's setting for that view (`updateUserLayoutAt`), e.g.
  `viewCells["my-own"]["card-profile"].settings.default.content`.
- Rename and Delete move and drop the view's `viewCells` with it.
- Save as copies what is ON SCREEN (`usePageViews`' `shownTrees`: the
  session's trees with its pending ops replayed) — the template and the
  view's cells — into the new view only. The editing session then ends.
- The views row names the PAGE's view also from inside a container
  (`usePageEditing().pageView`; the nested plan has a view of its own).
- "Reset to original" (`cell-reset-layout`) is in the chrome of every
  container in a user's or a role's view. `resetLayoutOp` drops the
  overlay's own layouts inside it (the shown view's, and any held for every
  view). It is a pending change like any other, and is disabled where the
  overlay holds nothing of its own (`ownLayoutCells`).

What stays outside a view:

- The settings of the widgets INSIDE a card stay per user
  (`cells["card-1/button"]`), as every cell's settings do.
- A prebuilt view has no layouts of its own inside cards: on the shared page
  the layout is the card's widget template, the same in every prebuilt view.

### Packages

- `@wirework/engine` (`trees.ts`), all pure: `putPageTemplate`,
  `putUserPageTemplate` (writes and selects), `selectUserPageView`,
  `renameUserPageTemplate`, `removeUserPageTemplate` (unselects when it was
  the view).
- `@wirework/builder`: `pageViews(trees, page)` (the list, one pass over the
  two trees), `freeTemplateName`, `templateNameProblem` (returns the first
  problem), the file format, the `ViewProblem` and `ViewsLock` codes,
  `usePageViews` (list, selection, the five actions, the panel's state) and
  the routing in `usePageEditing`.
- `@wirework/antd-builder`: `PageViews` — a Select grouped into _Prebuilt_
  and _Mine_, the five buttons, and the panel. Problems and locks are codes;
  their words are `DEFAULT_PAGE_VIEW_TEXTS`.
- The playground composes them in `use-playground.ts`.

Every control is reachable from a test: the list's options carry the view's
NAME as their title, the shown view's kind is a `data-kind` fact, every
refusal is text under one test id.

Tested by `e2e/features/page-views.feature`, `containers.feature` (a
shared view imported in a colleague's browser), `trees.test.ts`,
`view-layouts.test.ts`, `page-views.test.ts`, `use-page-views.test.tsx`,
`use-page-editing.test.tsx`, `page-views.test.tsx` and
`page-views.stories.tsx`.

### Not built

- A view that carries its cells' other settings — a widget's text inside a
  card stays the user's, in a file as on the page.
- A prebuilt view with layouts of its own inside containers, and so a file
  that carries some imported for everyone.
- Promoting a user view to prebuilt in one click (today: Share, turn the
  overlay off, Import).

## 4. Options weighed

The data model was not in question. The choices were about what is added
around it.

| Question                                   | Options                                                                                                                         | Chosen, and why                                                                                                                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Where the views are kept                   | A new `views` structure, or the templates resolve already reads                                                                 | The existing templates: nothing new to invent.                                                                                                                                                    |
| How a view's kind is known                 | A stored `kind` field, or the place it lives                                                                                    | The place: a kind derived from the tree cannot lie, and a file cannot claim to be prebuilt.                                                                                                       |
| What a view carries                        | The layout alone, or also a per-view overlay of the author's widget settings                                                    | The layout, plus the layouts inside containers. Per-view widget settings would change resolve, validation and the editor for a secondary need.                                                    |
| How a view is shared                       | The clipboard only, or the JSON in a text box with Copy as a convenience                                                        | The text box: the user can read it and paste from it.                                                                                                                                             |
| What a view FILE carries of its containers | Nothing (the page's layout alone); every layout inside as shown; or the layouts the view has of its own, in the overlay's shape | The view's own, in the overlay's shape: an unchanged card keeps following the shared page, the file reads and upgrades as an overlay does, and one function narrows it going out and coming back. |
| A file with more than layouts in `cells`   | Strip it in silence, or refuse the file                                                                                         | Refuse: a file from somebody else is what it says or is not read (ADR-0019).                                                                                                                      |
| Such a file imported for everyone          | Drop the inner layouts, write them into the shared widget templates, or refuse with the reason                                  | Refuse: dropping loses what was shared without a word, and the shared templates are every view's.                                                                                                 |
| Where the controls open                    | A modal dialog, or a panel                                                                                                      | A panel above the page, as the widget editor has: nothing floats over the page.                                                                                                                   |
| Who may create a prebuilt view             | Configuration only, or the same controls                                                                                        | The same controls, by the edit target: otherwise the default view is a fixture nobody can create.                                                                                                 |

Two limits are accepted:

- A shared view carries LAYOUTS only — the page's and the ones inside its
  containers. Cell settings are keyed by page, not by view, so a shared
  view loses the author's widget tweaks.
- A shared file names the page's widgets and models. On a page changed
  since, those cells show as problems: resolve reports them loudly and
  nothing is dropped.
