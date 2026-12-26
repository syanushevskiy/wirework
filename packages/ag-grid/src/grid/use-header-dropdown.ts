/**
 * The box a column's filter opens from its header, driven WITHOUT antd's
 * Table: the three boxes of the table kit (HeaderValues, HeaderSearch,
 * HeaderPeriod) take a filter dropdown's props — the keys being edited and
 * the confirm / clear / close callbacks antd's Table hands them. Here the
 * same props are made from the table's filter choice: the keys are a DRAFT
 * of what the column is filtered by, confirming applies them as the column's
 * choice, and whatever changes the choice elsewhere — the bar, the filters
 * menu, "Reset Filters" — shows in the box.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type Key } from "react";
import type { FilterDropdownProps } from "antd/es/table/interface";
import { NO_DATES, type ColumnFilter } from "@wirework/widget-contracts";
import type { ColumnChoice, FilterChoice } from "@wirework/antd-widgets/table-kit";

const NO_KEYS: string[] = [];

/** antd's controls that open a popup of their own, where Escape is theirs. */
const OWN_POPUP = ".ant-select, .ant-picker";

/** What a column is filtered by, as a dropdown's keys: its values, its one text, or the two ends of its period. */
export function appliedKeys(filter: ColumnFilter, property: string, choice: FilterChoice): string[] {
  if (filter.kind === "values") return choice.filterIn[property] ?? NO_KEYS;
  if (filter.kind === "text") {
    const text = choice.filterLike[property] ?? "";
    return text === "" ? NO_KEYS : [text];
  }
  const [from, to] = choice.filterBetween[property] ?? NO_DATES;
  return from === "" && to === "" ? NO_KEYS : [from, to];
}

/** A dropdown's keys as the column's choice. */
export function choiceOf(filter: ColumnFilter, keys: readonly string[]): ColumnChoice {
  if (filter.kind === "values") return { kind: "values", values: [...keys] };
  if (filter.kind === "text") return { kind: "text", text: keys[0] ?? "" };
  return { kind: "dates", period: [keys[0] ?? "", keys[1] ?? ""] };
}

/** Keys as one text, a text's edges trimmed — what is applied is trimmed too. */
const asText = (keys: readonly string[]): string => keys.map((key) => key.trim()).join("\n");

export interface HeaderDropdownView {
  open: boolean;
  setOpen: (open: boolean) => void;
  /** What the kit's box is given. */
  dropdown: FilterDropdownProps;
  /** Whether the column is filtered by anything: the trigger says so. */
  active: boolean;
}

export function useHeaderDropdown(
  filter: ColumnFilter,
  property: string,
  choice: FilterChoice,
  choose: (property: string, next: ColumnChoice) => void,
): HeaderDropdownView {
  const [open, setOpen] = useState(false);
  const applied = useMemo(() => appliedKeys(filter, property, choice), [filter, property, choice]);
  const appliedText = asText(applied);

  // The draft, and what was applied when it was last looked at. Derived while rendering: a choice that changed
  // to something the draft does not already say (elsewhere, or trimmed) replaces the draft.
  const [held, setHeld] = useState({ applied: appliedText, keys: applied });
  let { keys } = held;
  if (held.applied !== appliedText) {
    keys = asText(held.keys) === appliedText ? held.keys : applied;
    setHeld({ applied: appliedText, keys });
  }

  // The keys last set: a box sets them and confirms in one breath, before a render in between.
  const latest = useRef(keys);
  useEffect(() => {
    latest.current = keys;
  }, [keys]);

  const apply = useCallback(
    (next: readonly string[]) => choose(property, choiceOf(filter, next)),
    [choose, property, filter],
  );

  const setSelectedKeys = useCallback((next: Key[]) => {
    const texts = next.map(String);
    latest.current = texts;
    setHeld((last) => ({ ...last, keys: texts }));
  }, []);
  const confirm = useCallback<FilterDropdownProps["confirm"]>(
    (param) => {
      apply(latest.current);
      if (param?.closeDropdown !== false) setOpen(false);
    },
    [apply],
  );
  const clearFilters = useCallback<NonNullable<FilterDropdownProps["clearFilters"]>>(
    (param) => {
      latest.current = NO_KEYS;
      setHeld((last) => ({ ...last, keys: NO_KEYS }));
      if (param?.confirm === true) apply(NO_KEYS);
      if (param?.closeDropdown === true) setOpen(false);
    },
    [apply],
  );
  const close = useCallback(() => setOpen(false), []);

  // Escape closes the box wherever the focus is — a period's box takes none when it opens. Not from inside a
  // control with a popup of its own (a list of options, a calendar): there Escape closes that popup.
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (event.target instanceof Element && event.target.closest(OWN_POPUP) !== null) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const dropdown = useMemo<FilterDropdownProps>(
    () => ({
      prefixCls: "ww-grid-filter",
      selectedKeys: keys,
      setSelectedKeys,
      confirm,
      clearFilters,
      close,
      visible: open,
    }),
    [keys, setSelectedKeys, confirm, clearFilters, close, open],
  );

  return { open, setOpen, dropdown, active: applied.length > 0 };
}
