/**
 * Pure helpers over FlexLayout's model JSON: walk tabs, add a tab to the
 * main tabset (creating it if needed), remove a tab. Nodes are plain
 * objects `{ type: "row" | "tabset" | "tab", children?, id?, selected? }`.
 */
import { MAIN_TABSET_ID, type FlexLayoutModelJson } from "./schema";

type JsonNode = Record<string, unknown> & { type?: string; children?: unknown[] };

const isNode = (value: unknown): value is JsonNode =>
  value !== null && typeof value === "object" && !Array.isArray(value);

const childrenOf = (node: JsonNode): JsonNode[] => (Array.isArray(node.children) ? node.children.filter(isNode) : []);

/** Ids of every tab in the tree, in document order. */
export function tabIds(model: FlexLayoutModelJson): string[] {
  const ids: string[] = [];
  const walk = (node: JsonNode): void => {
    if (node.type === "tab" && typeof node.id === "string") ids.push(node.id);
    childrenOf(node).forEach(walk);
  };
  walk(model.layout as JsonNode);
  return ids;
}

/** Add a tab for `cellId` to the main tabset (first tabset found, or a new one), selected. */
export function addTab(model: FlexLayoutModelJson, cellId: string): FlexLayoutModelJson {
  const tab: JsonNode = { type: "tab", id: cellId, name: cellId, component: "cell" };
  let added = false;
  const visit = (node: JsonNode): JsonNode => {
    if (!added && node.type === "tabset") {
      added = true;
      const children = [...childrenOf(node), tab];
      return { ...node, children, selected: children.length - 1 };
    }
    return Array.isArray(node.children) ? { ...node, children: childrenOf(node).map(visit) } : node;
  };
  const layout = visit(model.layout as JsonNode);
  if (added) return { ...model, layout };
  // No tabset anywhere: create the main one under the root row.
  const tabset: JsonNode = { type: "tabset", id: MAIN_TABSET_ID, children: [tab], selected: 0 };
  return { ...model, layout: { ...layout, children: [...childrenOf(layout), tabset] } };
}

/**
 * Remove the tab for `cellId`. The tab the user had SELECTED stays
 * selected: removing an earlier tab shifts the index down (an index that
 * stays would silently show the next tab); removing the selected tab itself
 * selects its neighbour, kept in range.
 */
export function removeTab(model: FlexLayoutModelJson, cellId: string): FlexLayoutModelJson {
  const visit = (node: JsonNode): JsonNode => {
    if (!Array.isArray(node.children)) return node;
    const before = childrenOf(node);
    const removedAt = before.findIndex((child) => child.type === "tab" && child.id === cellId);
    const children = before.filter((_, index) => index !== removedAt).map(visit);
    if (typeof node.selected !== "number") return { ...node, children };
    const shifted = removedAt !== -1 && removedAt < node.selected ? node.selected - 1 : node.selected;
    return { ...node, children, selected: Math.min(shifted, Math.max(0, children.length - 1)) };
  };
  return { ...model, layout: visit(model.layout as JsonNode) };
}

/**
 * Make the model agree with the cell list (the source of truth): drop tabs
 * whose cell is gone, add a tab for every cell without one. The library may
 * report a change from a model instance that predates our last edit.
 */
export function reconcile(model: FlexLayoutModelJson, cellIds: readonly string[]): FlexLayoutModelJson {
  const wanted = new Set(cellIds);
  const present = new Set(tabIds(model));
  const pruned = tabIds(model)
    .filter((id) => !wanted.has(id))
    .reduce((current, id) => removeTab(current, id), model);
  return cellIds.filter((id) => !present.has(id)).reduce((current, id) => addTab(current, id), pruned);
}

/** What finds a row or a tabset again that was written without an id: its kind and the tabs in it. */
function placeOf(node: JsonNode): string {
  const tabs = (within: JsonNode): unknown[] =>
    within.type === "tab" ? [within.id] : childrenOf(within).flatMap(tabs);
  return JSON.stringify([node.type, tabs(node)]);
}

const everyNode = (node: JsonNode): JsonNode[] => [node, ...childrenOf(node).flatMap(everyNode)];

const same = (name: string, one: Record<string, unknown>, other: Record<string, unknown>): boolean =>
  JSON.stringify(one[name]) === JSON.stringify(other[name]);

/** The library makes up an id for each node without one, another one each time it reads the document. */
const isMadeUp = (id: unknown): boolean => typeof id === "string" && id.startsWith("#");

/**
 * For each node the library drew, the one that was written: by its id, or else by what it holds, the outer one first
 * where one row in another holds the same. Each is found once: the library refuses the same id twice.
 */
function nodesBehind(drawn: FlexLayoutModelJson, written: FlexLayoutModelJson) {
  const own = everyNode(written.layout as JsonNode);
  const nameless = own.filter((node) => node.id === undefined);
  const found = new Map<unknown, { was: JsonNode; mine: JsonNode }>();
  for (const was of everyNode(drawn.layout as JsonNode)) {
    const at = nameless.findIndex((node) => placeOf(node) === placeOf(was));
    const mine = own.find((node) => node.id === was.id) ?? (at === -1 ? undefined : nameless.splice(at, 1)[0]);
    if (mine !== undefined) found.set(was.id, { was, mine });
  }
  return found;
}

/** The library's, which it does not write. */
const DEFAULT_WEIGHT = 100;

/**
 * What the user changed, put into the document as it was written. The library writes its whole document its own way:
 * with ids it made up, the settings the renderer gave it and the tabset that was pressed last, and without what is a
 * default anyway. None of that is a change of the layout, so what was written stands.
 *
 * `drawn` is the library's own writing of `written`, before anything was changed: what is missing there already was a
 * default, and nothing that was taken away.
 */
export function asWritten(
  written: FlexLayoutModelJson,
  drawn: FlexLayoutModelJson,
  changed: FlexLayoutModelJson,
): FlexLayoutModelJson {
  const behind = nodesBehind(drawn, written);
  const write = (node: JsonNode): JsonNode => {
    const { id, active: _pressedLast, ...said } = node;
    const children = Array.isArray(node.children) ? { children: childrenOf(node).map(write) } : {};
    const known = behind.get(id);
    if (known === undefined) return { ...(isMadeUp(id) ? {} : { id }), ...said, ...children };
    const { was, mine } = known;
    // What the library left out as a default is still written, when it is one. A weight can be left out because it is
    // that of a row which was dissolved: what was written for the tabset in it is not what is seen.
    const kept = Object.entries(mine).filter(
      ([name, value]) => name in node || (!(name in was) && (name !== "weight" || value === DEFAULT_WEIGHT)),
    );
    // A weight the library gave by itself is that of a row it dissolved, whose tabset stands in its place.
    const news = Object.entries(said).filter(([name]) => name in mine || name === "weight" || !same(name, node, was));
    return { ...Object.fromEntries(kept), ...Object.fromEntries(news), ...children };
  };

  const others = Object.entries(changed).filter(
    ([name]) => name !== "global" && name !== "layout" && !same(name, changed, drawn),
  );
  return { ...written, ...Object.fromEntries(others), layout: write(changed.layout as JsonNode) };
}

/** An empty model: one root row holding the (empty) main tabset. */
export function emptyModel(): FlexLayoutModelJson {
  return {
    global: {},
    layout: { type: "row", children: [{ type: "tabset", id: MAIN_TABSET_ID, children: [] }] },
  };
}

/** Between two panes: the library's splitter, half of it on each side. */
const HALF_SPLITTER_PX = 4;
/** The library gives a pane that weighs nothing this much, so that it is still there. */
const LEAST_WEIGHT = 0.001;

/**
 * What of a node is drawn: the library takes a tabset without a tab off the layout when it reads the document, unless
 * the document keeps it, and a row with nothing in it.
 */
function drawnOf(node: JsonNode, kept: (tabset: JsonNode) => boolean): JsonNode | undefined {
  if (node.type === "tabset") return childrenOf(node).length > 0 || kept(node) ? node : undefined;
  const children = childrenOf(node).flatMap((child) => drawnOf(child, kept) ?? []);
  return children.length === 0 ? undefined : { ...node, children };
}

/** Where the panes will stand, as shares of the whole: rows lie across, the rows in them down, and so on. */
export function panePlaces(model: FlexLayoutModelJson) {
  const places: { id: string; left: string; top: string; width: string; height: string }[] = [];
  const add = (left: number, top: number, width: number, height: number): void => {
    const at = (share: number) => `calc(${share}% + ${HALF_SPLITTER_PX}px)`;
    const long = (share: number) => `calc(${share}% - ${2 * HALF_SPLITTER_PX}px)`;
    places.push({ id: String(places.length), left: at(left), top: at(top), width: long(width), height: long(height) });
  };
  const visit = (node: JsonNode, across: boolean, left: number, top: number, width: number, height: number): void => {
    if (node.type === "tabset") return add(left, top, width, height);
    const parts = childrenOf(node);
    const weightOf = ({ weight }: JsonNode) =>
      Math.max(LEAST_WEIGHT, typeof weight === "number" ? weight : DEFAULT_WEIGHT);
    const whole = parts.reduce((sum, part) => sum + weightOf(part), 0);
    let before = 0;
    for (const part of parts) {
      const share = weightOf(part) / whole;
      if (across) visit(part, false, left + before * width, top, share * width, height);
      else visit(part, true, left, top + before * height, width, share * height);
      before += share;
    }
  };
  const layout = model.layout as JsonNode;
  const kept = (tabset: JsonNode): boolean =>
    (tabset["enableDeleteWhenEmpty"] ?? model.global?.["tabSetEnableDeleteWhenEmpty"]) === false ||
    (tabset["enableClose"] ?? model.global?.["tabSetEnableClose"]) === false;
  const drawn = drawnOf(layout, kept);
  // Nothing left, or one tabset made as large as the whole: one pane.
  const alone = drawn === undefined || everyNode(drawn).some((node) => node["maximized"] === true);
  if (alone) add(0, 0, 100, 100);
  else visit(drawn, model.global?.["rootOrientationVertical"] !== true, 0, 0, 100, 100);
  return places;
}
