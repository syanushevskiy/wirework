/**
 * ROW SELECTION of every table kind (the `rowSelection` setting,
 * doc/ADR/0031-row-selection-and-bulk-actions.md): which rows are selected
 * with their checkboxes, and what a press of one does.
 *
 * What is selected is the rows' KEYS, and it is the page's state: read from
 * the `selectedKeys` port, and every change EMITTED as `row-selection-changed`,
 * which writes it back by default. With the port unbound the table keeps the
 * keys itself — the checkboxes work, the page still hears every change. A
 * key stays selected while its row is not among the rows held (a windowed
 * list that moved on): the table never drops what the page did not.
 */
import { useCallback, useMemo, useRef, useState } from "react";
import type { Emit, PortDefinition, ReadableStore } from "@wirework/schema";
import { usePort } from "@wirework/react";
import type { RowSelectionMode, tableEvents, TableRow } from "@wirework/widget-contracts";
import { heldSelection, sameKeys, toggledAll, toggledKey, toggledRange, type HeldSelection } from "../row-selection";
import type { RenderedRow } from "./use-table-rows";

/** The event the checkboxes emit — the part of every table kind's events the row selection decides. */
export type SelectionEvents = Pick<typeof tableEvents, "row-selection-changed">;

/** What a table shows of its row selection, and what its checkboxes do. */
export interface RowSelectionView {
  /** The keys of every row selected, in the order they were selected. */
  keys: readonly string[];
  /** The rows selected among the rows the table holds, in the list's order. */
  rows: TableRow[];
  isSelected: (key: string) => boolean;
  /** Of the rows held: none, some or all are selected — the header's checkbox. */
  held: HeldSelection;
  /** The table holds no row: the header's checkbox has nothing to select. */
  empty: boolean;
  /** A row's checkbox pressed; with Shift, every row from the last one pressed to it. */
  toggle: (key: string, range: boolean) => void;
  /** The header's checkbox pressed: every row held, or none of them. */
  toggleAll: () => void;
  clear: () => void;
}

const NO_KEYS: readonly string[] = [];

/** The row selection of a table — what every table kind asks with its paths, its ports and its setting. */
export function useRowSelection(
  store: ReadableStore,
  emit: Emit<SelectionEvents>,
  paths: { selectedKeys?: string | undefined },
  ports: { selectedKeys: PortDefinition<string[]> },
  settings: { rowSelection: RowSelectionMode },
  rendered: RenderedRow[],
): RowSelectionView | undefined {
  const path = paths.selectedKeys;
  const bound = usePort(store, path, ports.selectedKeys);
  const [own, setOwn] = useState(NO_KEYS);
  const keys = (path === undefined ? own : bound) ?? NO_KEYS;
  // The row last pressed: where a Shift+click's range begins. Forgotten whenever the selection is made anew — by
  // the header's checkbox, by Clear — and not used while nothing is selected: the page may have cleared it.
  const anchor = useRef<string | undefined>(undefined);

  const order = useMemo(() => rendered.map((row) => row.key), [rendered]);
  const rowsOf = useCallback(
    (selected: ReadonlySet<string>) => rendered.filter((row) => selected.has(row.key)).map((row) => row.row),
    [rendered],
  );
  const change = useCallback(
    (next: string[]) => {
      // A press that changed nothing (the header's on an empty list, Clear with nothing selected) says nothing.
      if (sameKeys(next, keys)) return;
      if (path === undefined) setOwn(next);
      emit("row-selection-changed", { keys: next, rows: rowsOf(new Set(next)) });
    },
    [path, keys, emit, rowsOf],
  );

  return useMemo(() => {
    if (settings.rowSelection === "none") return undefined;
    const selected = new Set(keys);
    const startOver = (next: string[]): void => {
      anchor.current = undefined;
      change(next);
    };
    return {
      keys,
      rows: rowsOf(selected),
      isSelected: (key) => selected.has(key),
      held: heldSelection(keys, order),
      empty: order.length === 0,
      toggle: (key, range) => {
        change(range && keys.length > 0 ? toggledRange(keys, order, anchor.current, key) : toggledKey(keys, key));
        anchor.current = key;
      },
      toggleAll: () => startOver(toggledAll(keys, order)),
      clear: () => startOver([]),
    };
  }, [settings.rowSelection, keys, order, rowsOf, change]);
}
