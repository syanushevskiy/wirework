/**
 * PageView — renders a page plan with the layout engine it declares.
 *
 * A PURE renderer: all resolution (template selection, user overlay merge,
 * registry lookups, validation) happens in the framework-agnostic
 * `resolvePage`, memoized once per input change in `usePagePlan` — never per
 * cell per render, and not at all when the host passes the plan it already
 * holds. Every problem renders as a visible, test-addressable placeholder
 * instead of failing silently: page problems, an ignored user overlay, the
 * layout engine's warnings, a crashing layout renderer.
 *
 * The engine plugin named by the template renders the layout; PageView
 * gives it the validated template, the resolved cells, a `renderCell`
 * callback (widget in its error boundary with a cell-scoped `emit` and a
 * read-only store) and, in edit mode, a `renderChrome` callback with the
 * Edit/Remove actions the engine places wherever its library allows
 * (doc/ADR/0003-layout-engines.md). The plan's declared reactions — the
 * cells' and the page's own — stay subscribed while mounted, and the page's
 * `load` event fires once per opening (doc/ADR/0002-widget-events.md).
 *
 * NOTE: registries are treated as immutable after mount — register all
 * widgets and engines BEFORE rendering.
 */
import { useId, useRef, type ComponentType, type ErrorInfo } from "react";
import type { EventBus, Store, UserViewModels, ViewModels } from "@wirework/schema";
import type {
  ActionRegistry,
  AppearanceRegistry,
  LayoutEngineRegistry,
  Migrations,
  PredicateRegistry,
  ResolvedCell,
  ResolvedPage,
  WidgetRegistry,
} from "@wirework/engine";
import { useCellLoading } from "./lazy";
import { useCellFocus } from "./useCellFocus";
import { useArrival, useRemovalFocus, type ArrivedCell } from "./useCellPlace";
import type { LayoutRendererProps, NewWidgetAsked } from "./layout";
import { PageContext } from "./PageContext";
import { PageReloadContext } from "./useAnnounce";
import { usePageLoad } from "./usePageLoad";
import { usePagePlan } from "./usePagePlan";
import { usePageRenderers, type RemoveLabel } from "./usePageRenderers";
import { usePreload } from "./usePreload";
import { useReactions } from "./useReactions";
import { LayoutErrorBoundary } from "./WidgetErrorBoundary";
import type { ResetLayout, WrapCell } from "./CellChrome";

/** A crash PageView isolated — in one widget's cell, or in the layout renderer — for the host to report. */
export type PageError = { error: Error; info: ErrorInfo } & (
  { in: "widget"; cell: string; widget: string } | { in: "layout"; engine: string }
);

export interface PageViewProps {
  page: string;
  viewModels: ViewModels;
  userViewModels?: UserViewModels | undefined;
  /**
   * The roles the user holds (doc/ADR/0012-roles.md), in the session's order
   * from the broadest to the most specific: their entries in
   * `viewModels.roles` are read between the base and the user's overlay.
   */
  roles?: readonly string[] | undefined;
  registry: WidgetRegistry;
  layoutEngines: LayoutEngineRegistry;
  /** Host actions that `call` reactions may invoke. */
  actions?: ActionRegistry | undefined;
  /** The predicates a cell's `when` may name (doc/ADR/0008-conditions.md); the standard ones alone when absent. */
  predicates?: PredicateRegistry | undefined;
  /** The appearances a cell's `appear` and `disappear` may name; the standard ones alone when absent. */
  appearances?: AppearanceRegistry | undefined;
  /**
   * The data formats this version reads (doc/ADR/0017-versioning-and-upgrades.md): an overlay saved by a newer
   * version is not applied — the shared page shows, with a note — and pages saved by one are not shown at all.
   * Absent: format 1, and any stamp above it is refused.
   */
  migrations?: Migrations | undefined;
  /**
   * An already-resolved plan (from `usePagePlan`) for these same inputs.
   * When given, PageView renders it and resolves nothing itself.
   */
  plan?: ResolvedPage | undefined;
  store: Store;
  bus: EventBus;
  /** Edit mode: the engine's interactive editing + per-cell chrome. */
  editable?: boolean | undefined;
  /** Engine-specific change payload after each drop/resize (see the engine's `applyChange`). */
  onLayoutChange?: ((change: unknown) => void) | undefined;
  /** Edit-mode chrome actions; a button renders only when its callback is given. */
  onEditCell?: ((cellId: string) => void) | undefined;
  onRemoveCell?: ((cellId: string) => void) | undefined;
  /** A container's "Edit content": open the layout it holds at `layoutPath` (doc/ADR/0009-containers.md). */
  onEditLayout?: ((cellId: string, layoutPath: string) => void) | undefined;
  /** "A new widget…" at a place of the page, where the layout engine has such places; keep it stable. */
  onNewWidget?: ((asked: NewWidgetAsked) => void) | undefined;
  /** "Wrap in a card": put the cell into a new container — the host names the button and does the wrapping. */
  wrapCell?: WrapCell | undefined;
  /** "Reset to original" on a container that holds a layout of the viewer's own — the host names the button and resets. */
  resetLayout?: ResetLayout | undefined;
  /**
   * What the button of `onRemoveCell` says ("Remove" when absent): "Hide" where the cell only leaves one's own view. A
   * function says it for each cell by its id; keep it stable.
   */
  removeLabel?: RemoveLabel | undefined;
  /**
   * A cell's name as a person reads it, for its handle, its tab and its buttons in edit mode, and where it is shown
   * alone; its id when absent. Keep it stable.
   */
  cellTitle?: ((cell: ResolvedCell) => string) | undefined;
  /** The cell the last edit BROUGHT (added, shown again): scrolled into view, marked, and given the keyboard's focus. */
  arrived?: ArrivedCell | undefined;
  /**
   * Change it to LOAD THE PAGE AGAIN — for a host that changed the page
   * while it is open (an editor after Add or Save): every widget that asks
   * for its data when it appears (a table's `load`) asks again, then the
   * page's own `load` fires again — IN PLACE, by the NEW configuration.
   * Nothing remounts and the store is untouched.
   */
  reloadKey?: string | number | undefined;
  /** A crash the page isolated (a widget, the layout renderer): report it — the placeholder is shown either way. */
  onError?: ((report: PageError) => void) | undefined;
  /**
   * ONE WIDGET ALONE (doc/ADR/0027-one-widget-alone.md): every cell of the page — not those inside a container —
   * gets a small "Show alone" button at its top-right corner (seen when the cell is under the pointer or holds the
   * keyboard's focus); pressed, the page shows that widget alone across its whole width, under a bar that names it
   * and offers "Show all widgets" (Escape too). Never in edit mode. Off by default.
   */
  focusable?: boolean | undefined;
}

const NO_CELLS: readonly ResolvedCell[] = [];

export function PageView({
  page,
  viewModels,
  userViewModels,
  roles,
  registry,
  layoutEngines,
  actions,
  predicates,
  appearances,
  migrations,
  plan: providedPlan,
  store,
  bus,
  editable = false,
  onLayoutChange,
  onEditCell,
  onRemoveCell,
  onEditLayout,
  onNewWidget,
  wrapCell,
  resetLayout,
  removeLabel,
  cellTitle,
  arrived,
  reloadKey,
  onError,
  focusable = false,
}: PageViewProps) {
  // Render-only component: resolution lives in the hooks (guidelines).
  const plan = usePagePlan(
    { viewModels, userViewModels, roles, page, registry, layoutEngines, actions, predicates, appearances, migrations },
    providedPlan,
  );
  useReactions(bus, store, plan, actions);
  // The code of what the page shows — a lazy renderer, lazy widgets — asked for at once (doc/ADR/0018-lazy-widgets.md).
  usePreload(plan, layoutEngines);
  // The page's own `load` event: what `viewModels.on.<page>.load` declares runs once per opening.
  usePageLoad(bus, store, page, reloadKey);
  // Resolution already checked the engine exists; the cast narrows the
  // opaque renderer slot to this adapter's React shape.
  const engine = plan.problem === undefined ? plan.engine : undefined;
  const Renderer = (engine === undefined ? undefined : layoutEngines.get(engine)?.renderer) as
    ComponentType<LayoutRendererProps> | undefined;
  // … and an engine whose library is on its way: the page says so, and a failure reaches the host.
  const loading = useCellLoading(Renderer, (error) => {
    if (engine !== undefined) onError?.({ in: "layout", engine, error, info: { componentStack: null } });
  });
  const exitId = useId();
  const planned = plan.problem === undefined ? plan.cells : NO_CELLS;
  const focus = useCellFocus(planned, focusable && !editable, exitId);
  // The keyboard's place while cells come and go in edit mode.
  const root = useRef<HTMLDivElement>(null);
  const removeCell = useRemovalFocus(root, planned, onRemoveCell);
  // No cell stands anywhere before the engine's library is there, however long that takes: led to it then.
  useArrival(root, editable ? arrived : undefined, loading);
  const { cells, cellById, titleOf, renderCell, renderChrome, scope } = usePageRenderers({
    plan,
    viewModels,
    registry,
    layoutEngines,
    actions,
    store,
    bus,
    predicates,
    appearances,
    editable,
    onEditCell,
    onRemoveCell: removeCell,
    onEditLayout,
    wrapCell,
    resetLayout,
    removeLabel,
    cellTitle,
    onError,
    focus,
  });
  const alone = focus?.focused;

  const overlayNote = plan.overlayProblem ? (
    <div className="ww-page-note" data-testid="overlay-ignored">
      <span role="status">Your own version could not be used, so the shared page is shown.</span>
      {/* A path in what is stored: a developer's to read, one press away from the sentence that is everybody's. */}
      <details>
        <summary>Details</summary>
        {plan.overlayProblem}
      </details>
    </div>
  ) : null;

  if (plan.problem !== undefined) {
    return (
      <>
        {overlayNote}
        <div role="alert" className="ww-page-problem" data-testid="page-problem">
          {plan.problem}
        </div>
      </>
    );
  }

  if (!Renderer) {
    return (
      <div role="alert" className="ww-page-problem" data-testid="page-problem">
        Layout engine &quot;{plan.engine}&quot; has no renderer
      </div>
    );
  }

  return (
    <div
      ref={root}
      className="ww-page"
      // The last cell taken off the page hands the keyboard to the page itself.
      tabIndex={editable ? -1 : undefined}
      data-testid="page"
      data-page={plan.page}
      data-view={plan.view}
      data-engine={plan.engine}
      data-layout-mode={editable ? "edit" : "view"}
      {...(loading ? { "data-loading": "true" } : {})}
      {...(alone === undefined ? {} : { "data-alone": alone.key })}
    >
      {overlayNote}
      {alone !== undefined && focus !== undefined ? (
        <div role="region" aria-label="One widget alone" className="ww-alone-bar" data-testid="alone-bar">
          <span className="ww-alone-text">
            Showing <strong>{titleOf(alone.key) ?? alone.key}</strong> alone — the other widgets are hidden.
          </span>
          <button
            type="button"
            id={exitId}
            className="ww-alone-exit"
            data-testid="alone-exit"
            aria-keyshortcuts="Escape"
            onClick={focus.showAll}
          >
            Show all widgets
          </button>
          <kbd className="ww-alone-key" aria-hidden="true">
            Esc
          </kbd>
        </div>
      ) : null}
      {plan.warnings.length > 0 ? (
        <ul role="status" className="ww-page-note" data-testid="page-warnings">
          {plan.warnings.map((warning) => (
            <li key={warning}>{warning}</li>
          ))}
        </ul>
      ) : null}
      {/* resetKey: a new template (fixed in the inspector, say) retries the renderer. */}
      <LayoutErrorBoundary
        engine={plan.engine}
        resetKey={plan.template}
        onError={(error, info) => onError?.({ in: "layout", engine: plan.engine, error, info })}
      >
        {/* The reload signal: every widget under the page announces itself again when it changes (useAfterMount). */}
        <PageReloadContext value={reloadKey}>
          {/* What the layouts inside this page's containers render with (NestedLayout). */}
          <PageContext value={scope}>
            {alone === undefined ? (
              <Renderer
                template={plan.template}
                cells={cells}
                cellById={cellById}
                editable={editable}
                onChange={onLayoutChange}
                renderCell={renderCell}
                renderChrome={renderChrome}
                titleOf={titleOf}
                onNewWidget={editable ? onNewWidget : undefined}
              />
            ) : (
              // The one widget across the page, out of the layout: the others are not drawn at all — their data
              // stays in the store, and they ask for it again when the page shows whole (doc/ADR/0027).
              <div className="ww-alone" data-testid="alone" data-cell={alone.key}>
                {renderCell(alone)}
              </div>
            )}
          </PageContext>
        </PageReloadContext>
      </LayoutErrorBoundary>
    </div>
  );
}
