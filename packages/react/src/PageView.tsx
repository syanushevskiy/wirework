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
import { useId, type ComponentType, type ErrorInfo } from "react";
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
import { useCellFocus } from "./useCellFocus";
import type { LayoutRendererProps } from "./layout";
import { PageContext } from "./PageContext";
import { PageReloadContext } from "./useAnnounce";
import { usePageLoad } from "./usePageLoad";
import { usePagePlan } from "./usePagePlan";
import { usePageRenderers } from "./usePageRenderers";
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
  /** "Wrap in a card": put the cell into a new container — the host names the button and does the wrapping. */
  wrapCell?: WrapCell | undefined;
  /** "Reset to original" on a container that holds a layout of the viewer's own — the host names the button and resets. */
  resetLayout?: ResetLayout | undefined;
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
  wrapCell,
  resetLayout,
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
  const exitId = useId();
  const focus = useCellFocus(plan.problem === undefined ? plan.cells : NO_CELLS, focusable && !editable, exitId);
  const { cells, cellById, renderCell, renderChrome, scope } = usePageRenderers({
    plan,
    viewModels,
    // An overlay the plan ignored (invalid, or of a format this version does not read) is not what the layouts
    // inside the page's containers are read through either.
    userViewModels: plan.overlayProblem === undefined ? userViewModels : undefined,
    roles,
    registry,
    layoutEngines,
    actions,
    store,
    bus,
    predicates,
    appearances,
    editable,
    onEditCell,
    onRemoveCell,
    onEditLayout,
    wrapCell,
    resetLayout,
    onError,
    focus,
  });
  const alone = focus?.focused;

  const overlayNote = plan.overlayProblem ? (
    <div role="status" className="ww-page-note" data-testid="overlay-ignored">
      Your personal view could not be applied, so the shared page is shown: {plan.overlayProblem}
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

  // Resolution already checked the engine exists; the cast narrows the
  // opaque renderer slot to this adapter's React shape.
  const Renderer = layoutEngines.get(plan.engine)?.renderer as ComponentType<LayoutRendererProps> | undefined;
  if (!Renderer) {
    return (
      <div role="alert" className="ww-page-problem" data-testid="page-problem">
        Layout engine &quot;{plan.engine}&quot; has no renderer
      </div>
    );
  }

  return (
    <div
      className="ww-page"
      data-testid="page"
      data-page={plan.page}
      data-view={plan.view}
      data-engine={plan.engine}
      data-layout-mode={editable ? "edit" : "view"}
      {...(alone === undefined ? {} : { "data-alone": alone.key })}
    >
      {overlayNote}
      {alone !== undefined && focus !== undefined ? (
        <div role="region" aria-label="One widget alone" className="ww-alone-bar" data-testid="alone-bar">
          <span className="ww-alone-text">
            Showing <strong>{alone.key}</strong> alone — the other widgets are hidden.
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
