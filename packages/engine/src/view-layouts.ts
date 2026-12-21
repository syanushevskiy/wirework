/**
 * What ONE VIEW of a page holds beside the page's layout, as it TRAVELS
 * (doc/ADR/0006-page-views.md, "The file"): the layouts INSIDE its
 * containers — a card's content, a tab's — and nothing else. A view's own
 * cell entries (`viewCells.<view>`) are narrowed to that before they go into
 * a file, and again when a file comes back: the file is somebody else's
 * (doc/ADR/0019-security.md), and a view is a layout — it chooses no widget
 * template and carries no other setting.
 *
 * Pure: the entries come back narrowed, with what was left out and what an
 * engine refuses said beside them. Whether that is a refusal is the
 * caller's: a file read is refused, a file written simply leaves it out.
 */
import {
  setPath,
  type AnyWidgetDefinition,
  type CellBase,
  type PageViewModel,
  type ViewModels,
  type WidgetUserViewModel,
} from "@wirework/schema";
import type { Overlays } from "./layers";
import { resolveTemplate, type LayoutEngineRegistry } from "./layout-engines";
import { chainSteps, layoutsOf, locateLayoutAt, MAX_LAYOUT_DEPTH } from "./nesting";
import type { WidgetRegistry } from "./registry";

export interface ViewLayoutsInput {
  registry: WidgetRegistry;
  layoutEngines: LayoutEngineRegistry;
  viewModels: ViewModels;
  /** The layers the view is read through, under what it holds for itself: the roles' entries, then the user's. */
  overlays: Overlays;
  page: string;
}

export interface ViewLayouts {
  /** The layouts inside the view's containers, by the container's overlay key (`card-1`, `card-1/card-2`); undefined when it holds none. */
  cells: Record<string, WidgetUserViewModel> | undefined;
  /** What the entries held that is NO layout inside a container, each at its place (`card-1: view`) — left out. */
  beside: readonly string[];
  /** The layouts their engines refuse, each at its place — kept as they were given. */
  problems: readonly string[];
}

/** The one view the walk reads the page as. */
const VIEW = "view";

/** One entry narrowed: what is kept of it, what was left out, what an engine refuses. */
interface Narrowed {
  kept: WidgetUserViewModel | undefined;
  beside: string[];
  problems: string[];
}

/** A cell entry narrowed to the layouts its container holds, each as its engine validated it. */
function narrowed(
  layoutEngines: LayoutEngineRegistry,
  key: string,
  entry: WidgetUserViewModel,
  definition: AnyWidgetDefinition | undefined,
): Narrowed {
  const contains = definition?.contains ?? [];
  const beside = entry.view === undefined ? [] : [`${key}: view`];
  const problems: string[] = [];
  const settings = Object.entries(entry.settings ?? {}).flatMap(([name, held]) => {
    const layouts = Object.entries(held).filter(([setting]) => contains.includes(setting));
    beside.push(
      ...Object.keys(held)
        .filter((setting) => !contains.includes(setting))
        .map((setting) => `${key}: settings.${name}.${setting}`),
    );
    if (definition === undefined || layouts.length === 0) return [];
    let checked: Record<string, unknown> = Object.fromEntries(layouts);
    for (const { path, template } of layoutsOf(definition, checked)) {
      const resolved = resolveTemplate(layoutEngines, template);
      if (resolved.problem === undefined) checked = setPath(checked, path, resolved.template);
      else problems.push(`${key}: ${path}: ${resolved.problem}`);
    }
    return [[name, checked] as const];
  });
  return { kept: settings.length === 0 ? undefined : { settings: Object.fromEntries(settings) }, beside, problems };
}

/**
 * A view's own cell entries narrowed to the LAYOUTS INSIDE ITS CONTAINERS.
 * `template` is the view's layout of the page; an entry is read by its key —
 * the chain of containers down to the cell (`card-1`, `card-1/card-2`,
 * `tabs-1/tabs.0.content/card-2`) —, found in the layout that chain leads to
 * as the view shows it, and kept only for what its widget's definition says
 * holds a layout (`contains`). An entry whose key names no cell of the view
 * (a container since removed, a page that differs) is dropped: nobody would
 * read it.
 */
export function viewLayoutCells(
  { registry, layoutEngines, viewModels, overlays, page }: ViewLayoutsInput,
  template: PageViewModel,
  cells: Record<string, WidgetUserViewModel> | undefined,
): ViewLayouts {
  if (cells === undefined) return { cells: undefined, beside: [], problems: [] };
  // The view ALONE: its layout as the page's one template, read through the layers' cells and — last — its own.
  const only: ViewModels = { ...viewModels, pages: { [page]: { [VIEW]: template } } };
  const layers: Overlays = [...overlays.map((overlay) => overlay.pages?.[page]?.cells ?? {}), cells].map((held) => ({
    pages: { [page]: { cells: held } },
  }));
  const cellAt = (key: string): CellBase | undefined => {
    if (chainSteps(key).length > MAX_LAYOUT_DEPTH) return undefined;
    const cut = key.lastIndexOf("/");
    const layout = cut < 0 ? template : locateLayoutAt(layoutEngines, only, layers, page, key.slice(0, cut))?.template;
    const resolved = resolveTemplate(layoutEngines, layout);
    return resolved.problem === undefined ? resolved.cells.find((cell) => cell.id === key.slice(cut + 1)) : undefined;
  };
  const read = Object.entries(cells).flatMap(([key, entry]) => {
    const cell = cellAt(key);
    return cell === undefined ? [] : [{ key, ...narrowed(layoutEngines, key, entry, registry.get(cell.widget)) }];
  });
  const kept = read.flatMap(({ key, kept: entry }) => (entry === undefined ? [] : [[key, entry] as const]));
  return {
    cells: kept.length === 0 ? undefined : Object.fromEntries(kept),
    beside: read.flatMap((entry) => entry.beside),
    problems: read.flatMap((entry) => entry.problems),
  };
}
