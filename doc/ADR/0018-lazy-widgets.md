# ADR-0018: Lazy widgets — a widget's code is loaded by the pages that show it

- **Status:** Accepted — phase 1 built, and the layout engines of phase 2
- **Deciders:** the product owner

## 1. Decision

A widget's CONTRACT stays registered at boot; only its COMPONENT may be
loaded on demand. An implementation says `load: () => import("./file")`
instead of `component`, and the adapter (`@wirework/react`) does the rest:
the page asks for the code of the widgets it shows, a cell shows a quiet
placeholder until its widget arrives, and code that does not arrive is that
one cell's problem, with "Load again". A layout engine is loaded the same
way where the host asks for it: its rules at boot, its library with the
first page laid out with it. Phase 1 and the layout engines of phase 2 are
built; the rest of phase 2 and phase 3 are not.

## 2. Problem

**Goal.** Adding one big widget to one page does not slow down every
other page. The application opens as fast as before, however many big
widgets its pages collect over time.

**Context.** Some widgets need a lot of code: a code editor, a data
grid, a chart. If one page uses such a widget and we do nothing, every
visitor downloads that code — also those who never open that page. Each
such widget makes the whole application slower to open. Teams then
refuse useful widgets just to keep the first screen fast.

**Scope.**

- In: downloading a widget's code only when a page that shows it opens;
  what the user sees while it downloads; what happens when the download
  fails; an automatic check that this keeps working.
- In since 28 December 2026: the same for a layout engine's library.
- Not in: the same for the builder's widget previews — a later step.

**Acceptance criteria.**

- A page that does not use the big widget never downloads its code.
- On the page that uses it, the widget's place is kept free while the
  code downloads, so nothing jumps when it appears.
- If the download fails, only that widget shows a problem, with a "Load
  again" button. The rest of the page works.
- Coming back to the page does not download the code again.
- The automated build fails if a big widget's code ends up in what every
  visitor downloads.

What the decision rests on:

- A widget is two things of very different weight: its contract (ports,
  events, the settings schema — a few hundred bytes of data) and its
  component (React and whatever library it draws with). The definition
  already separates them: the schema calls the component "an OPAQUE slot",
  and the resolver, boot validation and the builder read the contract only.
  `CellView` is the one place a component is rendered.
- The registries are sealed at boot and resolution is synchronous: every
  page is validated against every registered widget before anything
  renders. A design that makes a DEFINITION arrive later breaks both.
- Widgets do not receive events; they read the store and emit. A widget
  that mounts a moment late misses nothing.
- A layout engine's `renderer` is the same kind of opaque slot, and a page
  uses one engine.

## 3. Details

### `load` instead of `component`

```ts
export const monacoEditor = implementContract(codeEditorContract, {
  type: "acme-code-editor",
  load: () => import("./code-editor"), // the module's default export is the component
});
```

- `implementContract` takes `load` (and `placeholder: { minHeight }`) in
  place of `component`. For a renderer or a hand-made definition the
  adapter exports `lazyComponent(load, { name, failed, minHeight })`
  (`lazy.tsx`): a component like any other, its loading state behind a
  symbol (`loadingOf`). `failed` is what it says when the code does not
  arrive, instead of the name and the reason.
- The `import()` is written in the host's code (or the widget package's),
  so the host's bundler cuts the chunk. The page author changes nothing:
  the cell says `"widget": "acme-code-editor"` as before.
- The wrapper starts the import at most once, however many cells and pages
  ask; it can be started ahead of rendering; after a failure it asks again
  when told to.
- Lazy belongs to the adapter alone. The schema, the engine and the
  registries do not change: one option on one function, no second
  registry, no naming convention, no plugin that rewrites imports.
- The default stays `component`. Lazy is opted into per widget, by the
  person who knows it is heavy; a widget with `component` has no
  placeholder and no cost.

### When the code is asked for

- `PageView` asks for the renderer's and the cells' code when the plan is
  known (`usePreload`) — all at once, in parallel, before the first render.
  A page that does not show the widget never asks for it.
- A cell with a condition is not preloaded, whether or not the condition
  holds: its widget asks for its code when it mounts. The same goes for a
  dialog's content, a tab or a panel not yet opened.
- `preloadPage(input)` is exported for a host's router: start a page's
  chunks on the menu item's hover.
- A layout engine's renderer that is late is asked for with them (below).

### What the cell shows meanwhile

- The cell's element is there from the first render with
  `data-loading="true"` and a neutral block inside (`cell-loading`,
  `aria-busy`).
- The block appears only after 200 ms (a CSS animation delay), so a cached
  chunk never flashes one. No spinner per cell.
- In an engine whose cells size to their content (flex rows, CSS grid with
  `auto` rows) the block has a least height, 4.5rem by default;
  `placeholder: { minHeight }` says the widget's own. In the grid engines
  the cell's size is the layout's and nothing moves.

### When the code does not arrive

A rejected import — the network, or a deploy that replaced the chunk while
the tab was open — is that cell's problem alone: the cell's `widget-error`
with `data-problem="load-failed"`, the message and a "Load again" button
(`widget-load-again`) that asks once more. The rest of the page works. The
host hears it through `onError`, as it hears a crash; a host that wants to
reload the application on a stale chunk does it there.

### Layout engines

Three of the five shipped engines draw with a library: 360 kB together
(97 kB gzipped), and most pages use one of them or none. So an engine has
two halves.

- **The rules**: its name, the template's schema and the operations on it.
  They need no library and are registered at boot. A page is checked,
  edited, imported and exported without the library, on a server too.
- **The renderer**, and with it the library. This half may be late.

A host that registers an engine as before changes nothing: the library is
in its first file. To have it late, it changes one import:

```ts
import { flexLayoutEngine } from "@wirework/engine-flexlayout/lazy";
```

The engine's name, its page files and its stylesheet stay the same. A host
that wraps the loading in something of its own takes the parts
(`flexLayoutRules`, `loadFlexLayoutView`). The author of an engine writes
`load` in place of `renderer` (`defineLayoutEngine`, ADR-0003).

What a page does then:

- It asks for the library together with its lazy widgets' code, before the
  first render. The library stays loaded for every later page.
- Until it is there, the page says `data-loading="true"` and shows a quiet
  block where each widget will stand (on FlexLayout one for each pane, whose
  tabs share it), as high as the whole will be. The engine tells the places
  from the template alone (`places`); without that it is one block. As in a
  cell, nothing shows for the first 200 ms.
- The widgets are not there yet, so a table asks for its data only then.
- An edit may begin before the library is there. A widget added meanwhile
  gets its block, and is led to once it stands. A person who is in a dialog
  or a field by then stays there: the widget is only marked.
- A library that does not arrive is said in one sentence, with "Load
  again". The rest of the application works, the host hears it through
  `onError`, and opening the page again asks for it again — a lazy
  widget's code too, but not a builder's preview of it, which is mounted
  anew with every letter. A file that a new version replaced never comes: the
  sentence ends with the advice to reload the page.
- A card with a layout of its own does the same inside the card. It asks
  when it is mounted.

What to know:

- One value import of the library in an engine's rules puts all of it back
  into the first file, and no test of behaviour notices. A test of each
  `/lazy` entry does (`lazy.test.ts`), and the bundle check for the two that
  are late in the demo.
- FlexLayout's own check of a document needs the whole library. So
  `model-check.ts` says the same rules without it. A test compares the two
  over thousands of documents, and fails when an update of the library
  changes them.
- `places` repeats what a library computes. A test of each engine holds it
  to the library. FlexLayout's borders are not counted: only the library
  knows how wide it draws them, so on a page with borders the panes move by
  that much when it arrives.
- The stylesheets stay in the first download: 36 kB, 5.5 kB gzipped.
- The page's `load` event comes before its widgets' while the library is on
  its way. On gridstack and FlexLayout it always did, late or not. With
  react-grid-layout late, the first opening has another order than the
  later ones: a page must not count on it.

### What a lazy widget's author must know

- The component's stylesheet is imported in the component's module, so it
  travels with the chunk.
- Anything else the library needs (Monaco's web workers) is set up inside
  that module.
- The CONTRACT module must not import the heavy library, even for a type:
  `import type` only. One value import and the split is gone, silently —
  the bundle check is what catches it.

### The builder's own code

What only a change of a page needs is late in the same way, each in a module
of its own (`lazyComponent`): the structure editor (ADR-0033) and the
customize bar's dialogs (ADR-0026) are asked for when they are first shown.
The forms a widget is set up in — `WidgetBuilder` and `WidgetEditor`, one
module, `widget-forms.ts` — are asked for when an edit BEGINS
(`lazy-widget-forms.tsx`): a widget's Edit is pressed after that, and its form
opens at once. Forms that did not arrive are asked for again by the next edit
as well as by "Load again", after which the keyboard is in the form. A host
without the bar gets them with the first form it renders. The forms are 62 kB,
which nobody who only looks at a page downloads any more. The code of the whole
page's text (ADR-0033) is asked for then too, where the edit offers it: it has no
screen of its own, so a hook of the builder loads it. What does not arrive
says so in a sentence, without a file's address: these are a person's to read.

The list behind a crumb that is a choice (ADR-0035) is late as well. It is
asked for when a line has such a crumb, so it is there at the press.

So are the tools of the css-grid engine (ADR-0013), 76 kB: they are asked for
when a page on it is edited. The page is not replaced by a placeholder while
they are on their way: it stays as it is read, with a line above it.

### The demo and how it is tested

- The text editor and the text comparison (ADR-0034) on the editor page
  (`/demo/editor`), whose heavy library is CodeMirror. Their loaders go
  through the demo's request tracking (`loadedCode`, `api/requests.ts`), so
  the slow-server steps hold their code back, and `wirework.loaded()` lists
  the code that arrived. That list is the demo's, not the adapter's.
- The libraries of FlexLayout and gridstack, through the same tracking
  (`host/layout-engines.ts`). react-grid-layout stays in the first file: the
  page the demo opens with needs it. Late, that page would show its first
  widget 0.14 s later than before on a slow line; as it is, half a second
  sooner.
- `pnpm check:bundle` (part of `pnpm check`, `scripts/check-bundle.mjs`)
  builds the playground and fails when the mark of anything late — CodeMirror,
  the builder's own code and the css-grid engine's tools above, the two layout
  libraries — is in the entry chunk or the entry is over 2,200 kB. It is the
  regression test: a split can be lost by one import and no scenario would
  notice.
- Proven by `lazy.test.tsx`, `lazy-widgets.feature` and
  `lazy-layouts.feature`; the builder's by `lazy-dialogs.test.tsx` and
  `lazy-widget-forms.test.tsx`.

### Not built

- **Phase 2 — what everybody downloads today.**
  - An entry per heavy standard widget (`@wirework/antd-widgets/table`,
    `/infinite-table`, `/date`, `/date-range`) and
    `createAntdWidgets({ lazy: true })` registering those with `load`. The
    rule is a number: a widget whose own dependencies are over about 30 kB
    gzipped is lazy, anything smaller is not — a request per label costs
    more than the label.
  - The builder's palette mounting a lazy widget's live preview only while
    its card is in view (an intersection observer); out of view, the name
    and description alone. Today the palette mounts every preview, so
    opening the catalog loads the editor's code.
- **Phase 3 — on request.** `preload: "page"` on an implementation (load
  with the page even while hidden — a dialog that must open instantly); a
  host recipe for stale chunks after a deploy.

Each part of phase 2 is worth doing only if a measurement says so.

### For the owner to decide

1. Lazy is opted into per widget by its author (as it is now), or every
   widget of a package is lazy by default.
2. When the heavy standard widgets of phase 2 come: before a host's Monaco,
   or after. The layout engines are done.
3. The placeholder: a quiet block after 200 ms (as it is now), or antd's
   skeleton — which would put a UI library's look into `@wirework/react`, a
   package that has none.

## 4. Options weighed

| Option                                                        | Verdict                                                                                                                                                                                                                                   |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Leave it to the host: a `Suspense` per cell, `React.lazy`  | The least code, and still possible. But chunks load as a waterfall (each when its cell first renders, a container's content after the container), React's `lazy` keeps a failed import failed for good, and the palette loads everything. |
| B. `load` on the implementation; the adapter owns the rest    | CHOSEN. Parallel loading from the plan the resolver already produces, a placeholder, a retry and a fact for tests; registries and validation untouched.                                                                                   |
| C. Register a widget when its page opens                      | Refused. Boot validation of the other pages reports "unknown widget", the seal goes, the palette is incomplete until every page was visited.                                                                                              |
| D. Lazy definitions — the contract too                        | Refused. Resolution, validation, the builder and every test of them become asynchronous, for a few hundred bytes of schema per widget.                                                                                                    |
| E. Split by page at build time (a bundler plugin reads pages) | Refused. Wrong the day a page changes at run time: a page saved in the builder, a role's view, an imported page file. Pages are data; the bundler cannot see them.                                                                        |

C and D trade the engine's two strongest properties — everything validated
at boot, resolution pure and synchronous — for bytes that are not the
heavy ones.

**Measurements.** Before the mechanism the playground was one JavaScript
file of 2,169 kB (666 kB gzipped; 3,600 modules): antd, the thirty-two
widgets, five layout engines with gridstack, FlexLayout and
react-grid-layout, the builder. With phase 1 the entry was 2,175 kB, and one small
widget was in a chunk of its own.
`@wirework/antd-widgets` exports `.` only, so a dynamic import of it is
one chunk with everything — hence the entries per heavy widget in phase 2.

The layout engines, on 28 December 2026 (kB, minified and gzipped):

| What                                 | JavaScript    |
| ------------------------------------ | ------------- |
| The first file, everything in it     | 2,409 and 746 |
| FlexLayout                           | 201 and 52    |
| gridstack                            | 92 and 25     |
| react-grid-layout                    | 67 and 21     |
| The first file without the first two | 2,117 and 670 |

The first widget on a slow line (Slow 4G, the middle of five runs): on the
home page after 5.5 s instead of 5.9, on a page of flex rows 5.5 instead of
5.9, on the FlexLayout page 6.4 instead of 5.9, the first time only. Coming
to that page from another one takes about a second the first time.

**Risks.**

- A stale chunk after a deploy is the failure hosts will actually meet.
  The retry and `onError` must be tried against a real redeploy, not only a
  mocked rejection.
- The editor is not the whole problem: antd's table (95 kB) and date
  pickers (105 kB) are in every visitor's download.
- HTTP caching saves the download, not the parse and compile time of every
  visit, and a host that releases weekly empties the cache weekly.
- Every lazy widget is a request and a possible flash: split all
  thirty-two and a page makes that many requests.
