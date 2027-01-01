/**
 * Whether FlexLayout can show a document, told WITHOUT the library: what its `Model.fromJson` refuses is a handful of
 * rules about the tree — which node may stand in which, a border's side, one id twice. The library is 200 kB that a
 * page without docking tabs never needs, and a check runs for every page: at boot, on a server, in the page editor.
 *
 * A test holds the two together (`model-check.test.ts`): whatever document it makes, this finds a problem exactly when
 * the library throws. A new version of the library that refuses something else fails there, not on somebody's page.
 * Only `children` that are a text are refused here and not there, where each letter is taken for a child.
 */
import type { FlexLayoutModelJson } from "./schema";

/** Where a border may stand. */
const SIDES = ["top", "bottom", "left", "right", "center"];
/** The library's own name for the layout that is not in a window of its own. */
const MAIN_LAYOUT_ID = "__main_layout_id__";

type Kind = "row" | "tabset" | "tabgroup" | "tab" | "border";
/** What stands in what. A tab without a `type` is a tab; what a tab group holds is taken for tabs unread. */
const INSIDE: Record<Exclude<Kind, "tab">, readonly Kind[]> = {
  row: ["row", "tabset"],
  tabset: ["tab", "tabgroup"],
  border: ["tab", "tabgroup"],
  tabgroup: ["tab"],
};

type Json = Record<string, unknown>;
const isSomething = (value: unknown): value is Json => value !== null && value !== undefined;

function childKind(parent: Exclude<Kind, "tab">, child: Json): Kind {
  if (parent === "tabgroup") return "tab";
  if (child["type"] === undefined && parent !== "row") return "tab";
  const kind = INSIDE[parent].find((allowed) => allowed === child["type"]);
  if (kind === undefined) {
    const expected = INSIDE[parent].map((allowed) => `"${allowed}"`).join(" or ");
    throw new Error(`a ${parent} cannot hold a "${String(child["type"])}" (expected ${expected})`);
  }
  return kind;
}

/** Reads the document as the library would; throws what is wrong with it. */
function read(model: FlexLayoutModelJson): void {
  const ids = new Set<unknown>();
  const node = (kind: Kind, json: unknown, givenId?: string): void => {
    if (!isSomething(json)) throw new Error(`a ${kind} is missing where one is listed`);
    const id = givenId ?? json["id"];
    if (id !== undefined && ids.has(id)) throw new Error(`two parts have the id "${String(id)}"`);
    // One without an id gets one of the library's making, which is nobody else's.
    if (id !== undefined) ids.add(id);
    const children = json["children"];
    if (kind === "tab" || !isSomething(children)) return;
    if (!Array.isArray(children)) throw new Error(`the children of a ${kind} are not a list`);
    for (const child of children as unknown[]) {
      if (!isSomething(child)) throw new Error(`a ${kind} has an empty place among its children`);
      node(childKind(kind, child), child);
    }
  };

  for (const border of model.borders ?? []) {
    const side = (border as Json | null)?.["location"];
    if (!SIDES.some((name) => name === side)) throw new Error(`a border stands at "${String(side)}"`);
    // The library names a border by its side, whatever id is written on it.
    node("border", border, `border_${String(side)}`);
  }
  // Layouts in windows of their own, under either of the library's names for them.
  const windows = model["subLayouts"] || model["popouts"];
  if (isSomething(windows)) {
    for (const [name, layout] of Object.entries(windows)) {
      if (name === MAIN_LAYOUT_ID) continue;
      if (!isSomething(layout)) throw new Error(`the layout "${name}" is empty`);
      node("row", layout["layout"]);
    }
  }
  node("row", model.layout);
}

/** Why FlexLayout cannot build its model from the document — the page would crash on it —, or nothing. */
export function modelProblems(model: FlexLayoutModelJson): string[] {
  try {
    read(model);
    return [];
  } catch (error) {
    return [`the model is not one FlexLayout can show: ${error instanceof Error ? error.message : String(error)}`];
  }
}
