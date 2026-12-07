/**
 * Shared cell renderer for every layout engine: a problem placeholder, or
 * the widget inside its error boundary with a cell-scoped `emit` and a
 * READ-ONLY view of the store (writes happen through reactions).
 * Placement is the engine renderer's job: it wraps what `renderCell`
 * returns in its own item (a grid item, a flex row slot, a tab).
 *
 * A cell with a CONDITION (`when`, doc/ADR/0008-conditions.md) keeps its
 * place whatever the answer: `data-when` says it, and while the condition
 * does not hold the widget is unmounted — or, in edit mode, shown dimmed
 * with a note saying why it would be hidden, so it can still be found and
 * edited. A predicate that throws is a crash of this cell: the placeholder,
 * and a report to the host.
 */
import { useMemo, type ComponentType, type ErrorInfo, type PointerEvent, type ReactNode } from "react";
import type { Appearance, EventBus, Store, When, WidgetProps } from "@wirework/schema";
import {
  readableStore,
  type CellProblem,
  type PredicateRegistry,
  type ResolvedCell,
  type ResolvedCellOk,
} from "@wirework/engine";
import { useCellLoading } from "./lazy";
import { CellKeyContext } from "./PageContext";
import { useCellEmitter } from "./useCellEmitter";
import { useShowing, type Showing } from "./useShowing";
import { useWhen } from "./useWhen";
import { WidgetCrash, WidgetErrorBoundary } from "./WidgetErrorBoundary";

export interface CellViewProps {
  cell: ResolvedCell;
  page: string;
  store: Store;
  bus: EventBus;
  /** The predicates a `when` may name; the standard ones alone when absent. */
  predicates?: PredicateRegistry | undefined;
  /** Edit mode: a cell whose condition does not hold stays visible, dimmed, with the reason. */
  editable?: boolean | undefined;
  /** The widget crashed (its placeholder is shown): for the host to report. */
  onError?: ((error: Error, info: ErrorInfo) => void) | undefined;
  /**
   * One widget alone (doc/ADR/0027-one-widget-alone.md): the cell's "Show alone" button — `alone` while it is the
   * one shown, so the same button brings the others back. Absent: no button (edit mode, a layout inside a container).
   */
  focus?: { alone: boolean; toggle: () => void } | undefined;
}

/** Four corners outward, or inward while the cell is shown alone: the picture of the button's two states. */
function FocusIcon({ alone }: { alone: boolean }) {
  return (
    <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
      <path
        d={alone ? "M6 1v5H1M10 1v5h5M6 15v-5H1M10 15v-5h5" : "M1 6V1h5M15 6V1h-5M1 10v5h5M15 10v5h-5"}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
      />
    </svg>
  );
}

/** What a widget lets the pointer press: where its own control is, the "Show alone" button steps aside. */
const PRESSABLE =
  "a[href], button, input, select, textarea, summary, label, [contenteditable='true'], [tabindex]:not([tabindex='-1'])," +
  " [role='button'], [role='link'], [role='tab'], [role='checkbox'], [role='switch'], [role='slider'], [role='menuitem']," +
  " [role='option'], [role='combobox'], [role='separator']";

/**
 * The button NEVER takes a press meant for the widget (doc/ADR/0027-one-widget-alone.md): it sits in the cell's
 * corner — the grid engines clip anything outside a cell —, where a widget may have a control of its own (a
 * pagination's Next). While the pointer is over the button's place and the widget has something pressable right
 * under it, the button steps aside (`data-yield`): out of sight and out of the pointer's way. Set on the element at
 * once, never through a render — the press follows the move within the same frame.
 */
function yieldToWidget(event: PointerEvent<HTMLDivElement>) {
  const cell = event.currentTarget;
  const button = cell.querySelector<HTMLElement>(":scope > .ww-cell-focus");
  if (button === null) return;
  const box = button.getBoundingClientRect();
  const { clientX: x, clientY: y } = event;
  const over = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  // The widget's own element under the pointer, beneath the button.
  const under = over
    ? document
        .elementsFromPoint(x, y)
        .find((element) => !button.contains(element) && element !== cell && cell.contains(element))
    : undefined;
  const control = under?.closest(PRESSABLE);
  if (control != null && cell.contains(control)) button.setAttribute("data-yield", "true");
  else button.removeAttribute("data-yield");
}

/** The cell's own button: shows it alone, or — shown alone — every widget again. */
function FocusButton({ cellKey, alone, toggle }: { cellKey: string; alone: boolean; toggle: () => void }) {
  const label = alone ? "Show all widgets" : `Show “${cellKey}” alone`;
  return (
    <button
      type="button"
      className="ww-cell-focus"
      data-testid="cell-focus"
      data-cell={cellKey}
      aria-pressed={alone}
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      <FocusIcon alone={alone} />
    </button>
  );
}

function problemMessage(problem: CellProblem): string {
  switch (problem.kind) {
    case "unknown-widget":
      return `Unknown widget "${problem.widget}"`;
    case "dangling-model-path":
      return `Dangling model path "${problem.path}"`;
    case "missing-template":
      return `No template "${problem.template}" at "${problem.path}"`;
    case "invalid-view-model":
      return `Invalid view model: ${problem.message}`;
    case "unmet-contract":
      return `Unmet contract: ${problem.message}`;
    case "duplicate-cell-id":
      return `Duplicate cell id "${problem.id}" — ids must be unique on a page`;
  }
}

function ProblemCell({ cell, problem }: CellViewProps & { problem: CellProblem }) {
  return (
    <div
      role="alert"
      className="ww-cell ww-cell-problem"
      data-testid="cell-problem"
      data-cell={cell.key}
      data-widget={cell.widget}
      data-problem={problem.kind}
    >
      {problemMessage(problem)}
    </div>
  );
}

/** The condition and the animations of a resolved view model, if it declares them. The one cast: the widget's own schema parsed it. */
const showingOf = (viewModel: unknown): { when?: When; appear?: Appearance; disappear?: Appearance } =>
  (viewModel as { when?: When; appear?: Appearance; disappear?: Appearance } | null) ?? {};

function WidgetCell({
  cell,
  page,
  store,
  bus,
  predicates,
  editable = false,
  onError,
  focus,
}: CellViewProps & { cell: ResolvedCellOk }) {
  const emit = useCellEmitter(bus, cell.definition, page, cell.key);
  const readable = useMemo(() => readableStore(store), [store]);
  const { when, appear, disappear } = showingOf(cell.viewModel);
  // A throwing predicate is reported by the hook, like a crashing widget.
  const { shown, error, text } = useWhen(readable, when, { predicates, onError });
  const showing = useShowing(shown, appear, disappear);
  // The registry stores framework-agnostic definitions; this adapter renders
  // React components (see ReactWidgetDefinition).
  const Widget = cell.definition.component as ComponentType<WidgetProps>;
  // A lazy widget's code on its way (doc/ADR/0018-lazy-widgets.md): the cell says so, and a failure reaches the host.
  const loading = useCellLoading(Widget, (failure) => onError?.(failure, { componentStack: null }));
  const hiddenNow = !shown && error === undefined;
  // The button only where there is a widget to see: not over a hidden one, a crash or code on its way.
  const focusable = focus !== undefined && showing.mounted && error === undefined && !loading;
  const classes = ["ww-cell", hiddenNow && editable ? "ww-cell-hidden-now" : "", focusable ? "ww-cell-focusable" : ""];
  return (
    <div
      className={classes.filter(Boolean).join(" ")}
      data-testid="cell"
      data-cell={cell.key}
      data-widget={cell.widget}
      data-kind={cell.definition.kind}
      data-fallback={cell.fallback?.used}
      {...(loading && showing.mounted ? { "data-loading": "true" } : {})}
      {...(when === undefined ? {} : { "data-when": String(shown) })}
      {...(appear === undefined ? {} : { "data-appear": appear })}
      {...(disappear === undefined ? {} : { "data-disappear": disappear })}
      {...(focusable ? { onPointerMove: yieldToWidget, onPointerOver: yieldToWidget } : {})}
    >
      {focusable ? <FocusButton cellKey={cell.key} alone={focus.alone} toggle={focus.toggle} /> : null}
      {error ? (
        <WidgetCrash widgetType={cell.widget} error={error} />
      ) : !showing.mounted && !editable ? null : (
        <Appearing showing={showing}>
          {hiddenNow ? (
            <div className="ww-cell-note" data-testid="cell-hidden-note">
              hidden now — shows {text}
            </div>
          ) : null}
          {/* resetKey: a re-resolved view model clears a previous crash state */}
          <WidgetErrorBoundary widgetType={cell.widget} resetKey={cell.viewModel} onError={onError}>
            {/* The cell's id, for a container to name the layouts it holds (NestedLayout). */}
            <CellKeyContext value={cell.key}>
              <Widget viewModel={cell.viewModel} store={readable} emit={emit} />
            </CellKeyContext>
          </WidgetErrorBoundary>
        </Appearing>
      )}
    </div>
  );
}

/**
 * The element a widget APPEARS and DISAPPEARS on: mounted with the
 * condition, its animation the named keyframes (`ww-<name>`, styles.css) —
 * forward on the way in, in reverse on the way out, whose end unmounts it.
 * A widget with nothing to play gets no element at all.
 */
function Appearing({ showing, children }: { showing: Showing; children: ReactNode }) {
  const { animation, leaving, onEnd } = showing;
  if (animation === undefined) return children;
  return (
    <div
      className={leaving ? "ww-appear ww-disappear" : "ww-appear"}
      // Computed from the view model: the one inline style the guidelines allow.
      style={{ animationName: `ww-${animation}` }}
      onAnimationEnd={onEnd}
    >
      {children}
    </div>
  );
}

export function CellView(props: CellViewProps) {
  const { cell } = props;
  // `problem` discriminates the union: no narrowing helper, no re-spread.
  if (cell.problem) return <ProblemCell {...props} problem={cell.problem} />;
  return <WidgetCell {...props} cell={cell} />;
}
