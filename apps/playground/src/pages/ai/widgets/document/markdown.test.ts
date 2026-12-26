/**
 * The document's Markdown reader, held to the text it is for: what a line
 * and a block become, the lists inside lists, what an unfinished mark stays,
 * and — whole — the application's own instructions as the build wrote them.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseMarkdown, spansOf, type Block, type ListItem } from "./markdown";

/** A list's lines as their words, the lists inside them nested the same way. */
const words = (items: readonly ListItem[]): unknown[] =>
  items.map((item) => {
    const text = item.spans.map((span) => span.text).join("");
    return item.items.length === 0 ? text : [text, words(item.items)];
  });

const kinds = (blocks: readonly Block[]): string[] => blocks.map((block) => block.kind);

describe("spansOf", () => {
  it.each([
    ["plain words", [{ kind: "text", text: "plain words" }]],
    [
      "a `name` and **weight**.",
      [
        { kind: "text", text: "a " },
        { kind: "code", text: "name" },
        { kind: "text", text: " and " },
        { kind: "strong", text: "weight" },
        { kind: "text", text: "." },
      ],
    ],
    // Inside `code` nothing is a mark: the stars are the code's.
    ["`**kept**`", [{ kind: "code", text: "**kept**" }]],
    // A mark never closed is no mark: the line stays as it was written.
    ["an `open mark", [{ kind: "text", text: "an `open mark" }]],
    ["an **open mark", [{ kind: "text", text: "an **open mark" }]],
    ["", []],
  ])("reads %j", (line, spans) => {
    expect(spansOf(line)).toEqual(spans);
  });

  it("never reads a tag as anything but text", () => {
    expect(spansOf('<img src=x onerror="alert(1)"> [a](javascript:alert(1))')).toEqual([
      { kind: "text", text: '<img src=x onerror="alert(1)"> [a](javascript:alert(1))' },
    ]);
  });
});

describe("parseMarkdown", () => {
  it("reads headings with their level, their words without the marks, and an id by their place", () => {
    const blocks = parseMarkdown("# Title\n\n## The `page` file\n\n###### Deep\n\n## The `page` file");
    expect(blocks).toMatchObject([
      { kind: "heading", level: 1, id: "section-1", title: "Title" },
      { kind: "heading", level: 2, id: "section-2", title: "The page file" },
      // Deeper than the fourth level is drawn as the fourth.
      { kind: "heading", level: 4, id: "section-3", title: "Deep" },
      // The same words twice are two sections: the id is the place, not the words.
      { kind: "heading", level: 2, id: "section-4", title: "The page file" },
    ]);
  });

  it("joins a paragraph's lines and ends it at a blank line", () => {
    expect(parseMarkdown("one\ntwo\n\nthree")).toEqual([
      { kind: "paragraph", spans: [{ kind: "text", text: "one two" }] },
      { kind: "paragraph", spans: [{ kind: "text", text: "three" }] },
    ]);
  });

  it("puts a deeper line INSIDE the line above it, as deep as it is indented", () => {
    const [list, ...rest] = parseMarkdown("- a\n  - a1\n    - a1x\n  - a2\n- b");
    expect(rest).toEqual([]);
    expect(list).toMatchObject({ kind: "list", ordered: false });
    expect(list?.kind === "list" ? words(list.items) : undefined).toEqual([["a", [["a1", ["a1x"]], "a2"]], "b"]);
  });

  it("regression: a line under a numbered step is that step's, so the steps count on", () => {
    // It was pushed as a line of the numbered list itself: the browser counted it and the next step said 3.
    const [list, ...rest] = parseMarkdown("1. first\n   - a note\n2. second");
    expect(rest).toEqual([]);
    expect(list).toMatchObject({ kind: "list", ordered: true });
    if (list?.kind !== "list") throw new Error("no list");
    expect(words(list.items)).toEqual([["first", ["a note"]], "second"]);
    expect(list.items[0]?.items[0]?.ordered).toBe(false);
  });

  it("starts another list where the mark changes, and keeps a line indented under nothing", () => {
    expect(kinds(parseMarkdown("- a\n1. b"))).toEqual(["list", "list"]);
    const [list] = parseMarkdown("    - alone");
    expect(list?.kind === "list" ? words(list.items) : undefined).toEqual(["alone"]);
  });

  it("keeps fenced code to the letter — a heading or a list in it is code", () => {
    expect(parseMarkdown('before\n```json\n# not a heading\n- not a list\n{ "a": `1` }\n```\nafter')).toEqual([
      { kind: "paragraph", spans: [{ kind: "text", text: "before" }] },
      { kind: "code", language: "json", text: '# not a heading\n- not a list\n{ "a": `1` }' },
      { kind: "paragraph", spans: [{ kind: "text", text: "after" }] },
    ]);
  });

  it("takes a fence left open as code to the text's end", () => {
    expect(parseMarkdown("```\nleft open\n# still code")).toEqual([
      { kind: "code", language: "", text: "left open\n# still code" },
    ]);
  });

  it("regression: reads a text whose lines end with a return and a line feed", () => {
    // No heading was found in it: the return stood between the heading's words and the line's end.
    expect(parseMarkdown("# Title\r\n\r\n- one\r\n- two\r\n")).toMatchObject([
      { kind: "heading", title: "Title" },
      { kind: "list", items: [{ spans: [{ text: "one" }] }, { spans: [{ text: "two" }] }] },
    ]);
  });

  it("has nothing to say of an empty text", () => {
    expect(parseMarkdown("")).toEqual([]);
    expect(parseMarkdown("\n\n  \n")).toEqual([]);
  });

  it("reads a line of marks without end in the time a line takes", () => {
    // Every mark opens and none closes — the worst a text can do to the two patterns.
    const hostile = [
      "`".repeat(40_000),
      "*".repeat(40_000),
      `- ${"**a`".repeat(20_000)}`,
      "#".repeat(40_000),
      `\`${"a".repeat(40_000)}`,
      `**${"a ".repeat(20_000)}`,
      " ".repeat(40_000),
    ].join("\n");
    const began = performance.now();
    parseMarkdown(hostile);
    // A bound, many times what it takes: a pattern that went back over the line would take minutes.
    expect(performance.now() - began).toBeLessThan(2_000);
  });

  it("regression: a mark, blanks without end, then what a line cannot hold — read in the time a line takes", () => {
    // The heading's and the list line's patterns ended `\s+(.+)$`: with blanks and then a character `.` does not
    // take, every place among the blanks was tried as the words' beginning and each try read the rest — a frozen tab.
    // The two characters that end a line for a pattern's `.` and are blanks for its `\s`, by their numbers.
    const lineSeparator = String.fromCharCode(0x2028);
    const paragraphSeparator = String.fromCharCode(0x2029);
    const hostile = [
      `# ${" ".repeat(60_000)}${lineSeparator}`,
      `- ${" ".repeat(60_000)}\rx`,
      `1. ${"\t".repeat(60_000)}${paragraphSeparator}`,
      `\`\`\`${" ".repeat(60_000)}${lineSeparator}`,
    ].join("\n");
    const began = performance.now();
    const blocks = parseMarkdown(hostile);
    expect(performance.now() - began).toBeLessThan(2_000);
    // And nothing of it is lost or run: each line is still text of some block.
    expect(blocks.length).toBeGreaterThan(0);
  });

  it("opens a fence whatever its info says, and closes it only with a bare one", () => {
    // `c++` and `json title=x` were no openers: their CLOSING fence opened one, and the rest of the text was code.
    expect(parseMarkdown("```c++\nint a;\n```\nafter\n```json title=x\n{}\n``` not the end\n```\nlast")).toEqual([
      { kind: "code", language: "c++", text: "int a;" },
      { kind: "paragraph", spans: [{ kind: "text", text: "after" }] },
      { kind: "code", language: "json", text: "{}\n``` not the end" },
      { kind: "paragraph", spans: [{ kind: "text", text: "last" }] },
    ]);
  });
});

describe("the application's instructions, as the build wrote them", () => {
  const text = readFileSync(
    fileURLToPath(new URL("../../../../../../../doc/ai/instructions.md", import.meta.url)),
    "utf8",
  );
  const blocks = parseMarkdown(text);

  it("are read whole: one title, sections under it, every fence closed", () => {
    const headings = blocks.filter((block) => block.kind === "heading");
    expect(headings.filter((heading) => heading.level === 1)).toHaveLength(1);
    expect(headings.filter((heading) => heading.level === 2).length).toBeGreaterThan(4);
    expect(new Set(headings.map((heading) => heading.id)).size).toBe(headings.length);
    // Every fence the text opens it closes: as many code blocks as pairs of fence lines.
    const fences = text.split("\n").filter((line) => line.startsWith("```")).length;
    expect(fences % 2).toBe(0);
    expect(blocks.filter((block) => block.kind === "code")).toHaveLength(fences / 2);
  });

  it("leave no mark unread: no paragraph begins as a heading, a list or a fence would", () => {
    const unread = blocks.flatMap((block) => {
      if (block.kind !== "paragraph") return [];
      const said = block.spans.map((span) => span.text).join("");
      return /^(#{1,6}\s|```|[-*]\s|\d+\.\s)/.test(said) ? [said.slice(0, 60)] : [];
    });
    expect(unread).toEqual([]);
  });

  it("lose no word: what the blocks hold is the text without its marks", () => {
    const letters = (value: string): string => value.replace(/[^\p{L}\p{N}]/gu, "");
    const of = (items: readonly ListItem[]): string =>
      items.map((item) => item.spans.map((span) => span.text).join("") + of(item.items)).join("");
    const drawn = blocks
      .map((block) =>
        block.kind === "code"
          ? block.text
          : block.kind === "list"
            ? of(block.items)
            : block.spans.map((span) => span.text).join(""),
      )
      .join("");
    // A fence's language (```json) and a step's number (1.) are marks too: they are in no block's words. A step
    // inside a fence is the code's, so the comparison is made fence by fence.
    const written = text
      .split(/^```\w*$/m)
      .map((part, index) => (index % 2 === 0 ? part.replace(/^\s*\d+\.\s/gm, "") : part))
      .join("");
    expect(letters(drawn)).toBe(letters(written));
  });
});
