/**
 * MARKDOWN, as much of it as the instructions for an AI agent are written
 * in — read into BLOCKS a component draws: headings, paragraphs, lists (a
 * list inside a list by its indent), fenced code, and, inside a line, `code`
 * and **strong** words. Pure, and deliberately small: the text is this
 * application's own (the engine's `aiInstructions`), not a document from
 * somewhere else — anything it does not know stays plain text, and nothing
 * in the text is ever run or drawn as HTML.
 */

/** A piece of a line: plain words, `code`, or **strong** ones. */
export interface Span {
  kind: "text" | "code" | "strong";
  text: string;
}

/** A line of a list, and the list inside it: the lines that stand deeper under it. */
export interface ListItem {
  /** Whether its own mark is a number: a list inside is numbered when its first line is. */
  ordered: boolean;
  spans: Span[];
  items: ListItem[];
}

export type Block =
  | { kind: "heading"; level: 1 | 2 | 3 | 4; id: string; title: string; spans: Span[] }
  | { kind: "paragraph"; spans: Span[] }
  | { kind: "list"; ordered: boolean; items: ListItem[] }
  | { kind: "code"; language: string; text: string };

/** How many blanks before its mark put a line one list deeper. */
const INDENT = 2;

/**
 * The patterns read a line in the time a line takes, WHATEVER the line holds — the text at the widget's port may be
 * anybody's. So the words after a mark begin at what is not a blank (`\S`): with `\s+(.+)$` a line of blanks ending
 * in a character `.` does not take was tried from every blank, each try reading the rest.
 */
const FENCE = "```";
const LANGUAGE = /^[\w+#.-]*/;
const HEADING = /^(#{1,6})\s+(\S.*)$/;
const LIST_LINE = /^(\s*)([-*]|\d+\.)\s+(\S.*)$/;
const SPANS = /`([^`]+)`|\*\*([^*]+)\*\*/g;

/** What a fence line says after its marks ("json", "" for a bare one); undefined for a line that is no fence. */
const fenceOf = (line: string): string | undefined =>
  line.startsWith(FENCE) ? line.slice(FENCE.length).trim() : undefined;

/** A line as spans: `code` and **strong** found, everything else as it is. */
export function spansOf(line: string): Span[] {
  const spans: Span[] = [];
  let read = 0;
  for (const found of line.matchAll(SPANS)) {
    if (found.index > read) spans.push({ kind: "text", text: line.slice(read, found.index) });
    spans.push(found[1] === undefined ? { kind: "strong", text: found[2] ?? "" } : { kind: "code", text: found[1] });
    read = found.index + found[0].length;
  }
  if (read < line.length) spans.push({ kind: "text", text: line.slice(read) });
  return spans;
}

/** A heading's words without their marks: what a list of sections says. */
const plain = (spans: readonly Span[]): string => spans.map((span) => span.text).join("");

/**
 * Where a line `depth` lists deep goes: the list itself, or the list inside the last line of each list above it —
 * as deep as there are lines to stand under (a line indented under nothing is the list's own).
 */
function listAt(items: ListItem[], depth: number): ListItem[] {
  let at = items;
  for (let level = 0; level < depth; level += 1) {
    const above = at.at(-1);
    if (above === undefined) break;
    at = above.items;
  }
  return at;
}

/** The text as blocks, in order. A heading's id is its place among the headings: unique, whatever it says. */
export function parseMarkdown(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  let code: { language: string; lines: string[] } | undefined;
  let headings = 0;

  /** The paragraph gathered so far ends: its lines are one text. */
  const endParagraph = () => {
    if (paragraph.length > 0) blocks.push({ kind: "paragraph", spans: spansOf(paragraph.join(" ")) });
    paragraph = [];
  };

  // A text saved on Windows ends its lines with a return and a line feed: both are the line's end.
  for (const line of source.split(/\r?\n/)) {
    const fence = fenceOf(line);
    if (code !== undefined) {
      // Inside a fence everything is the code's, until a BARE fence closes it.
      if (fence !== "") code.lines.push(line);
      else {
        blocks.push({ kind: "code", language: code.language, text: code.lines.join("\n") });
        code = undefined;
      }
      continue;
    }
    if (fence !== undefined) {
      // Whatever it says after its marks opens it; the first word of that is the language.
      endParagraph();
      code = { language: LANGUAGE.exec(fence)?.[0] ?? "", lines: [] };
      continue;
    }
    const heading = HEADING.exec(line);
    if (heading !== null) {
      endParagraph();
      const spans = spansOf(heading[2] ?? "");
      headings += 1;
      blocks.push({
        kind: "heading",
        // Deeper than four is drawn as the fourth.
        level: Math.min(heading[1]?.length ?? 1, 4) as 1 | 2 | 3 | 4,
        id: `section-${headings}`,
        title: plain(spans),
        spans,
      });
      continue;
    }
    const item = LIST_LINE.exec(line);
    if (item !== null) {
      endParagraph();
      const ordered = /\d/.test(item[2] ?? "");
      const depth = Math.floor((item[1]?.length ?? 0) / INDENT);
      const entry: ListItem = { ordered, spans: spansOf(item[3] ?? ""), items: [] };
      const last = blocks.at(-1);
      // The next line of the list before it — a deeper line goes INSIDE the line above it, whatever its own mark:
      // a list of its own there, so the numbers of the list around it count on.
      if (last?.kind === "list" && (last.ordered === ordered || depth > 0)) listAt(last.items, depth).push(entry);
      else blocks.push({ kind: "list", ordered, items: [entry] });
      continue;
    }
    if (line.trim() === "") endParagraph();
    else paragraph.push(line.trim());
  }
  endParagraph();
  // A fence left open at the text's end is code all the same.
  if (code !== undefined) blocks.push({ kind: "code", language: code.language, text: code.lines.join("\n") });
  return blocks;
}
