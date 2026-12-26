/**
 * The document, drawn. Render-only: the text, its blocks, the sections and
 * what the buttons do are use-document's. Every word is drawn as TEXT — a
 * span, a heading, a line of code — never as HTML of the text's own.
 */
import { createElement, type ReactNode } from "react";
import { Button } from "antd";
import type { ContractProps } from "@wirework/schema";
import { documentContract } from "./contract";
import type { Block, ListItem, Span } from "./markdown";
import { useDocument, type DocumentView } from "./use-document";
import "./document.css";

const spans = (line: readonly Span[]): ReactNode =>
  line.map((span, index) =>
    span.kind === "code" ? (
      <code key={index}>{span.text}</code>
    ) : span.kind === "strong" ? (
      <strong key={index}>{span.text}</strong>
    ) : (
      span.text
    ),
  );

/** A list, and inside each of its lines the list that stands under it — numbered when its first line is. */
const list = (ordered: boolean, items: readonly ListItem[], key?: number): ReactNode =>
  createElement(
    ordered ? "ol" : "ul",
    { key },
    items.map((item, index) => (
      <li key={index}>
        {spans(item.spans)}
        {item.items[0] === undefined ? null : list(item.items[0].ordered, item.items)}
      </li>
    )),
  );

function block(part: Block, index: number): ReactNode {
  if (part.kind === "heading") {
    return createElement(
      `h${part.level + 1}`,
      {
        key: index,
        // A jump brings the keyboard's focus here (use-document): a reader goes on from the heading.
        tabIndex: -1,
        "data-section": part.id,
        "data-level": part.level,
        "data-testid": "document-heading",
      },
      spans(part.spans),
    );
  }
  if (part.kind === "code") {
    return (
      <pre key={index} data-language={part.language}>
        <code>{part.text}</code>
      </pre>
    );
  }
  if (part.kind === "list") return list(part.ordered, part.items, index);
  return <p key={index}>{spans(part.spans)}</p>;
}

/** How the last Copy went, in words; nothing before the first. */
const COPY_WORDS: Readonly<Record<NonNullable<DocumentView["copied"]>, string>> = {
  yes: "Copied",
  failed: "Could not copy",
};

export function DocumentReader({ viewModel, store, emit }: ContractProps<typeof documentContract>) {
  // What is shown, and — apart from it — what the text's box is given as its `ref`.
  const [view, box] = useDocument(
    store,
    emit,
    viewModel.inputs.text,
    documentContract.io.inputs.text,
    viewModel.fileName,
  );
  const { empty } = view;
  return (
    <section
      className="ai-document"
      data-testid="document"
      aria-label={viewModel.label}
      data-file={viewModel.fileName}
      data-characters={view.text.length}
      data-sections={view.sections.length}
    >
      {/* What is done with the text first, at the start of the line: a page keeps a cell's far corner for itself. */}
      <div className="ai-document__bar">
        <Button
          size="small"
          type="primary"
          disabled={empty}
          onClick={view.download}
          data-testid="document-download"
        >{`Download ${viewModel.fileName}`}</Button>
        <Button size="small" disabled={empty} onClick={view.copy} data-testid="document-copy" data-copied={view.copied}>
          Copy
        </Button>
        {/* Said beside the button, and to a screen reader when it changes: the button stays "Copy". */}
        <span className="ai-document__note" role="status" data-testid="document-copy-status">
          {view.copied === undefined ? "" : COPY_WORDS[view.copied]}
        </span>
        <span className="ai-document__size" data-testid="document-size">
          {empty ? "Nothing to read yet" : `${view.text.length.toLocaleString("en-US")} characters`}
        </span>
      </div>
      {viewModel.contents && view.sections.length > 0 ? (
        <nav className="ai-document__contents" aria-label={`Sections of ${viewModel.label}`}>
          {view.sections.map((section) => (
            <Button
              key={section.id}
              type="link"
              size="small"
              onClick={() => view.jump(section.id)}
              data-testid="document-section"
              data-section={section.id}
            >
              {section.title}
            </Button>
          ))}
        </nav>
      ) : null}
      {/* The text is read in a box of its own, which the keyboard reaches and scrolls — named, so a reader knows what it is in. */}
      <div
        className="ai-document__text"
        ref={box}
        tabIndex={0}
        role="group"
        aria-label={`Text of ${viewModel.label}`}
        data-testid="document-text"
      >
        {view.blocks.map(block)}
      </div>
    </section>
  );
}
