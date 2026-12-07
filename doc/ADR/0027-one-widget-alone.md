# ADR-0027: One widget alone — a button on every widget hides the others

- **Status:** Accepted — built
- **Deciders:** the product owner

## 1. Context

A page holds many widgets; sometimes one of them is the work — a long table, a chart, a form — and the others are
in the way. The owner asked for "a button on every widget: select it, and all the other widgets are hidden".

## 2. Decision

`PageView` takes `focusable` (off by default; the playground turns it on for every page). Then:

- **Every cell of the page** — its own cells, not those inside a container's layout — gets a small button at its
  top-right corner (`cell-focus`, `data-cell`, named "Show “<id>” alone", four corners outward). At rest it is
  out of sight AND out of the pointer's way (`opacity: 0`, `pointer-events: none`), so it never covers a control of
  the widget; it comes into sight while the cell is under the pointer or the button holds the keyboard's focus
  (`:focus-visible`) — the row actions' rule (ADR-0020). It is not offered over a hidden widget, a crash, or code
  still on its way.
- **It never takes a press meant for the widget.** It must sit INSIDE the cell — react-grid-layout and gridstack
  clip anything outside an item —, in a corner where a widget may have a control of its own (a pagination's Next).
  So while the pointer is over the button's place and the widget has something pressable right under it (a link, a
  button, a field, anything focusable or with a control's role), the button steps aside (`data-yield`): out of sight
  and out of the pointer's way, set on the element at once so the press that follows the move lands on the widget.
  The button is 20 px, 2 px from the corner, where most widgets leave padding. A widget whose corner is ALL control
  (the pages' Next) offers the button by the keyboard alone. Found by the full suite: the first design covered Next.
- **Pressed**, the page shows that widget ALONE across its whole width (`alone`, at least 60 % of the window's
  height), under a bar (`alone-bar`, a region "One widget alone"): "Showing <id> alone — the other widgets are
  hidden.", a button **Show all widgets** (`alone-exit`) and the key that does the same, `Esc`. The page says
  `data-alone="<id>"`. The widget's own button stays in sight there, pressed (`aria-pressed`), named "Show all
  widgets", corners inward.
- **Back**: the bar's button, the widget's own button, or Escape — unless a control of the widget answers Escape
  itself (a field, an open menu or list, a dialog).
- **The keyboard's place**: on "Show all widgets" while one widget is alone; back on the widget's own button when the
  page shows whole — never lost to the page's top.
- **Never while the page is edited**: a layout is edited whole. Edit layout pressed while one widget is alone shows
  the page whole, and the choice is forgotten — the edit's end does not spring it back.
- A widget the page no longer has (another view chosen, a removal) lets the page show whole.

The logic is `useCellFocus` (`@wirework/react`), the button is `CellView`'s, the bar `PageView`'s; no engine changed.

## 3. The others are not drawn

While one widget is alone the page renders it OUT of the layout, and the layout not at all. The engines place cells
absolutely, in transforms, in tabsets — no one CSS rule makes one of their items fill the page — and a second copy
of the widget would mount it twice. So the others UNMOUNT, as a widget hidden by its condition does (ADR-0008):
their data stays in the store, and when the page shows whole they mount again and ANNOUNCE themselves again — a
table asks for its rows once more (its `load`). The widget shown alone mounts anew too. What a widget keeps only in
its own React state (a scroll position not bound to a port, an open menu) starts over.

## 4. Options weighed

1. **A button on every widget, the page re-rendered around the one** — chosen.
2. **A "Focus" item in a per-widget menu** — one more press, and a menu to find first.
3. **Hide the others by CSS, keeping everything mounted** — needs every engine's own rule (react-grid-layout's
   transforms, FlexLayout's tabsets); left for a later step should the reload in § 3 matter.
4. **A modal holding the widget** — a second mount over the page, and a dialog's focus trap for what is no dialog.
5. **A page-level "focus mode" picker** — a list of ids far from the widget meant.

## 5. Tests

`PageView.test.tsx` "one widget alone"; `e2e/features/alone.feature` (six scenarios, `alone.steps.ts`).
