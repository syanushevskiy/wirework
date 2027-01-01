/**
 * LAZY components (doc/ADR/0018-lazy-widgets.md): a component whose code is
 * asked for when it is first needed — a widget's, or a layout engine's
 * renderer. `lazyComponent(() => import("./code-editor"), { name })` is a
 * component like any other, so every place that renders a definition's
 * `component` keeps working; the registries, the resolver and validation
 * never learn the word.
 *
 * It shows a quiet placeholder while its code is on the way and, when the
 * code does not arrive, a problem with "Load again" — a rejected import is
 * asked for again, never remembered for good. The code is asked for ONCE
 * however many cells show the component, and may be asked for ahead of the
 * first render (`preload`, usePreload.ts).
 */
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";

/** What `import("./file")` gives: a module whose default export is the component. */
export type ComponentLoader<P> = () => Promise<{ default: ComponentType<P> }>;

export interface LazyOptions {
  /** What the problem names when the code does not arrive: the widget's type, the engine's name. */
  name: string;
  /**
   * What it says then, for something that a person knows by another name: a whole sentence ("The form could not be
   * loaded."). Absent, it names `name` and the reason, which may hold the address of a file.
   */
  failed?: string | undefined;
  /** The placeholder's least height (a CSS length) where a cell sizes to its content; 4.5rem when absent. */
  minHeight?: string | undefined;
  /** What the placeholder says: for something small that opens at a press, where an empty box looks broken. Absent, nothing. */
  waiting?: ReactNode;
}

/** … and of a layout engine's renderer, which stands for a whole page: what is drawn meanwhile comes from the template. */
export interface LazyLayoutOptions<P> {
  /** The engine's name. */
  name: string;
  places: (props: P) => ReactNode;
}

export type Loaded<P> =
  | { status: "idle" | "loading" }
  | { status: "ready"; component: ComponentType<P> }
  | { status: "failed"; error: Error };

/** The loading of one lazy component, for whoever wants to start it early or show its state. */
export interface Loading<P = never> {
  /** Ask for the code now, unless it was asked for already. */
  preload(): void;
  /** Ask AGAIN after a failure. */
  retry(): void;
  subscribe(listener: () => void): () => void;
  snapshot(): Loaded<P>;
}

const LOADING = Symbol.for("wirework.loading");

/**
 * Whether what is shown here asks again by itself for code that did not arrive. A preview does not: it is mounted anew
 * with every letter typed beside it, and each time every cell of the page with that widget would load and fail again.
 */
export const AsksAgain = createContext(true);

export type LazyComponent<P> = ComponentType<P> & { [LOADING]: Loading<P> };

const asError = (thrown: unknown): Error => (thrown instanceof Error ? thrown : new Error(String(thrown)));

/** What stands in the component's place: while its code is on the way, and when it did not arrive. */
interface Stand<P> {
  name: string;
  waiting: (props: P) => ReactNode;
  failed: (error: Error, retry: () => void) => ReactNode;
}

function lazily<P extends object>(load: ComponentLoader<P>, stand: Stand<P>): LazyComponent<P> {
  let current: Loaded<P> = { status: "idle" };
  const listeners = new Set<() => void>();
  const move = (next: Loaded<P>): void => {
    current = next;
    listeners.forEach((listener) => listener());
  };
  const ask = (): void => {
    move({ status: "loading" });
    // Asked for NOW, inside a promise: a loader that throws before it returns its own fails like one that rejects.
    new Promise<{ default: ComponentType<P> }>((resolve) => resolve(load()))
      .then((module) => {
        if (typeof module.default !== "function") throw new Error("the module has no default export to render");
        move({ status: "ready", component: module.default });
      })
      .catch((thrown: unknown) => move({ status: "failed", error: asError(thrown) }));
  };
  const loading: Loading<P> = {
    preload: () => {
      if (current.status === "idle") ask();
    },
    retry: () => {
      if (current.status === "failed") ask();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    snapshot: () => current,
  };

  function Lazy(props: P) {
    const loaded = useSyncExternalStore(loading.subscribe, loading.snapshot, loading.snapshot);
    // Shown without anybody having asked ahead (a preview, a widget that just appeared): ask now. Shown AGAIN after its
    // code did not arrive — the person left the page and came back —: ask again, without a press.
    const asksAgain = useContext(AsksAgain);
    useEffect(() => {
      loading.preload();
      if (asksAgain) loading.retry();
    }, [asksAgain]);
    if (loaded.status === "ready") {
      const Component = loaded.component;
      return <Component {...props} />;
    }
    return loaded.status === "failed" ? stand.failed(loaded.error, loading.retry) : stand.waiting(props);
  }
  Lazy.displayName = `Lazy(${stand.name})`;
  return Object.assign(Lazy, { [LOADING]: loading });
}

export function lazyComponent<P extends object>(load: ComponentLoader<P>, options: LazyOptions): LazyComponent<P> {
  return lazily(load, {
    name: options.name,
    failed: (error, retry) => (
      <div
        role="alert"
        className="ww-widget-error"
        data-testid="widget-error"
        data-widget={options.name}
        data-problem="load-failed"
      >
        {options.failed ?? `"${options.name}" could not be loaded: ${error.message}`}{" "}
        <button type="button" className="ww-cell-action" data-testid="widget-load-again" onClick={retry}>
          Load again
        </button>
      </div>
    ),
    waiting: () => (
      <div
        role="status"
        aria-busy="true"
        aria-label={`Loading ${options.name}`}
        className="ww-cell-loading"
        data-testid="cell-loading"
        // The one inline style the guidelines allow: computed from what the implementation said.
        style={options.minHeight === undefined ? undefined : { minHeight: options.minHeight }}
      >
        {options.waiting}
      </div>
    ),
  });
}

/**
 * A layout engine's renderer whose library is asked for by the pages that use it: the same loading, drawn for a whole
 * page — the places of its widgets meanwhile, and one sentence with "Load again" when the library does not arrive. A
 * file that a new version of the application replaced never does: then only the page loaded again helps, and it says so.
 */
export function lazyLayout<P extends object>(
  load: ComponentLoader<P>,
  options: LazyLayoutOptions<P>,
): LazyComponent<P> {
  return lazily(load, {
    name: options.name,
    failed: (_error, retry) => (
      <div
        role="alert"
        className="ww-page-problem"
        data-testid="layout-error"
        data-engine={options.name}
        data-problem="load-failed"
      >
        The layout could not be loaded.{" "}
        <button type="button" className="ww-cell-action" data-testid="layout-load-again" onClick={retry}>
          Load again
        </button>{" "}
        If that does not help, reload the page.
      </div>
    ),
    waiting: (props) => (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading the layout"
        className="ww-layout-loading"
        data-testid="layout-loading"
      >
        {options.places(props)}
      </div>
    ),
  });
}

/** The loading of a component, when it is a lazy one (a definition's `component` and `renderer` are opaque slots). */
export function loadingOf(component: unknown): Loading | undefined {
  return typeof component === "function" && LOADING in component
    ? (component as { [LOADING]: Loading })[LOADING]
    : undefined;
}

/** What a component that is not lazy reads: nothing was asked for, nothing will change. */
const NOTHING: Loaded<never> = { status: "idle" };
const neverChanges = (): (() => void) => () => undefined;
const nothingToLoad = (): Loaded<never> => NOTHING;

/**
 * What a cell says about its widget's code, and a page about its engine's: whether it is on the way
 * (`data-loading`), and a failure reported to the host once — the
 * placeholder and the problem themselves are the lazy component's own.
 * Only what fails while the cell is there is told: what failed on an
 * earlier visit is asked for again by this one, and may arrive.
 */
export function useCellLoading(component: unknown, onError?: (error: Error) => void): boolean {
  const loading = loadingOf(component);
  const loaded = useSyncExternalStore(
    loading?.subscribe ?? neverChanges,
    loading?.snapshot ?? nothingToLoad,
    loading?.snapshot ?? nothingToLoad,
  );
  // The host's reporter may be a new function every render: the one of the moment is told.
  const reporter = useRef(onError);
  useEffect(() => {
    reporter.current = onError;
  });
  useEffect(
    () =>
      loading?.subscribe(() => {
        const now = loading.snapshot();
        if (now.status === "failed") reporter.current?.(now.error);
      }),
    [loading],
  );
  return loading !== undefined && (loaded.status === "idle" || loaded.status === "loading");
}
