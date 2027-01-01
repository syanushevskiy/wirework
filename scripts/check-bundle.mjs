/**
 * The bundle check (doc/ADR/0018-lazy-widgets.md): what is loaded on demand stays so.
 *
 * Read after `pnpm --filter playground build`. The text editor and the text
 * comparison are registered with `load` (doc/ADR/0034-text-editor-widgets.md),
 * and the customize bar's editor — the same one — and its dialogs are asked
 * for when they are first shown, the forms of a widget and the text of the
 * whole page when an edit begins, the list of a breadcrumb's choice when a line
 * has one, the library of a layout engine by the first page laid out with it,
 * the tools a css-grid page is laid out with when such a page is edited.
 * So CodeMirror is in a chunk that all of its users share, and the dialogs, the
 * forms, that text, that list, each library and those tools are in ones of their
 * own — and one careless import (the component's module from a contract file, from the
 * registration, from anything the entry reaches) puts it back into what every
 * page downloads, with no test of behaviour noticing. This is the test that
 * notices: each one's mark is in exactly one chunk, never the entry, and the
 * entry stays within its budget.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const DIST = "apps/playground/dist";
/** What is loaded on demand, each by a string only its own modules hold. */
const LAZY = [
  // CodeMirror's own class (@codemirror/view), behind packages/text-editor/src/components.ts
  { name: "CodeMirror", mark: "cm-lineWrapping" },
  // packages/antd-builder/src/customize-dialogs.tsx, through its page-file-dialogs.tsx
  { name: "the customize bar's dialogs", mark: "page-export-panel" },
  // packages/antd-builder/src/widget-forms.ts, through its widget-form.tsx
  { name: "the form of a widget", mark: "widget-conditions-always" },
  // packages/builder/src/page-text.ts, with the engine's page-check.ts: a pattern only it has
  { name: "the whole page's text", mark: String.raw` cell\[\d+\]` },
  // packages/antd-widgets/src/widgets/crumb-choice-list.tsx, through its crumb-choice.tsx
  { name: "the list of a breadcrumb's choice", mark: "breadcrumb-choices" },
  // packages/engine-css-grid/src/edit/GridEditor.tsx, through its CssGridView.tsx
  { name: "the tools of a css-grid page", mark: "css-grid-head-menu" },
  // flexlayout-react's own class, behind packages/engine-flexlayout/src/lazy.ts
  { name: "FlexLayout", mark: "flexlayout__splitter" },
  // gridstack's own class, behind packages/engine-gridstack/src/lazy.ts
  { name: "gridstack", mark: "grid-stack-placeholder" },
];
/** What every visitor downloads, at most — today's entry plus room to breathe. Lower it when the entry shrinks. */
const ENTRY_BUDGET_KB = 2200;

const fail = (message) => {
  console.error(`check-bundle: ${message}`);
  process.exit(1);
};

let html;
try {
  html = readFileSync(join(DIST, "index.html"), "utf8");
} catch {
  fail(`no build at ${DIST} — run "pnpm --filter playground build" first`);
}

const entry = /<script[^>]*type="module"[^>]*src="\/?(assets\/[^"]+\.js)"/.exec(html)?.[1];
if (entry === undefined) fail("index.html names no entry script");

const chunks = readdirSync(join(DIST, "assets"))
  .filter((file) => file.endsWith(".js"))
  .map((file) => {
    const text = readFileSync(join(DIST, "assets", file), "utf8");
    return { file: `assets/${file}`, kb: Math.round(Buffer.byteLength(text) / 1000), text };
  });

const entryChunk = chunks.find((chunk) => chunk.file === entry);
if (entryChunk === undefined) fail(`the entry ${entry} is not among the built chunks`);

const found = LAZY.map(({ name, mark }) => {
  if (entryChunk.text.includes(mark)) {
    fail(`${name} is in the ENTRY chunk (${entry}): something the application starts with imports its component`);
  }
  const marked = chunks.filter((chunk) => chunk.text.includes(mark));
  if (marked.length !== 1) {
    fail(`the mark of ${name} is in ${marked.length} chunks (expected exactly one, apart from the entry)`);
  }
  return `${name} in ${marked[0].file}, ${marked[0].kb} kB`;
});
if (entryChunk.kb > ENTRY_BUDGET_KB) {
  fail(`the entry chunk is ${entryChunk.kb} kB, over its budget of ${ENTRY_BUDGET_KB} kB`);
}

console.log(`check-bundle: entry ${entryChunk.kb} kB (budget ${ENTRY_BUDGET_KB} kB); ${found.join("; ")}`);
