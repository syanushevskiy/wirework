/**
 * ALL logic of the structure's text editor lives here (guidelines: render-only components): one CodeMirror view in
 * the element it is given, for as long as the component stands. The text is the caller's — `value` — and what is
 * typed goes back through `onChange`; a value that is not what the editor shows (the page changed under it) is put
 * in as one change, which Undo takes back like any other.
 *
 * Tab is not taken: the keyboard leaves the editor as it leaves any field (doc/ADR/0026-customization-ux.md).
 */
import { useEffect, useRef, type RefObject } from "react";
import { defaultKeymap, history, historyKeymap } from "@codemirror/commands";
import { json } from "@codemirror/lang-json";
import {
  bracketMatching,
  defaultHighlightStyle,
  foldGutter,
  foldKeymap,
  indentOnInput,
  syntaxHighlighting,
} from "@codemirror/language";
import { highlightSelectionMatches, searchKeymap } from "@codemirror/search";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, highlightActiveLine, keymap, lineNumbers } from "@codemirror/view";

export interface CodeMirrorInput {
  value: string;
  onChange: (text: string) => void;
  /** The field's name for a screen reader. */
  label: string;
  /** The text cannot be taken as it is; `describedBy` is where it says why. */
  invalid: boolean;
  describedBy: string;
}

const attributes = ({ label, invalid, describedBy }: Pick<CodeMirrorInput, "label" | "invalid" | "describedBy">) =>
  EditorView.contentAttributes.of({
    "aria-label": label,
    "aria-invalid": String(invalid),
    ...(invalid ? { "aria-describedby": describedBy } : {}),
    "data-testid": "page-structure-text",
  });

export function useCodeMirror({
  value,
  onChange,
  label,
  invalid,
  describedBy,
}: CodeMirrorInput): RefObject<HTMLDivElement | null> {
  const parent = useRef<HTMLDivElement>(null);
  const editor = useRef<{ view: EditorView; said: Compartment } | undefined>(undefined);
  // What the editor starts with and whom it tells, read when they are needed: a new function is no new editor.
  const latest = useRef({ value, onChange, label, invalid, describedBy });
  useEffect(() => {
    latest.current = { value, onChange, label, invalid, describedBy };
  });

  useEffect(() => {
    if (parent.current === null) return undefined;
    const said = new Compartment();
    const view = new EditorView({
      parent: parent.current,
      state: EditorState.create({
        doc: latest.current.value,
        extensions: [
          lineNumbers(),
          foldGutter(),
          history(),
          indentOnInput(),
          bracketMatching(),
          highlightActiveLine(),
          highlightSelectionMatches(),
          syntaxHighlighting(defaultHighlightStyle),
          json(),
          keymap.of([...searchKeymap, ...defaultKeymap, ...historyKeymap, ...foldKeymap]),
          said.of(attributes(latest.current)),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) latest.current.onChange(update.state.doc.toString());
          }),
        ],
      }),
    });
    editor.current = { view, said };
    return () => {
      editor.current = undefined;
      view.destroy();
    };
  }, []);

  useEffect(() => {
    const view = editor.current?.view;
    if (view === undefined || view.state.doc.toString() === value) return;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
  }, [value]);
  useEffect(() => {
    const current = editor.current;
    current?.view.dispatch({ effects: current.said.reconfigure(attributes({ label, invalid, describedBy })) });
  }, [label, invalid, describedBy]);

  return parent;
}
