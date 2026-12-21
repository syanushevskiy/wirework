/**
 * The ROW ACTIONS of the two antd tables (doc/ADR/0020-row-actions.md): the
 * cell at the start of a row that holds them — and the row's checkbox, when
 * rows are selected with checkboxes —, the header over it, and the two
 * STANDARD actions — `favorite`, a star, and `button`, an icon the page
 * describes — which a host replaces by registering its own under the same
 * name (`createAntdTable({ rowActions })`).
 * Render-only: logic in useRowActions; WHEN an action shows is CSS.
 */
import { StarFilled, StarOutlined } from "@ant-design/icons";
import { Button, Checkbox } from "antd";
import { rowButtonSchema } from "@wirework/widget-contracts";
import { useActionButton } from "../hooks/use-action-button";
import type { RowActionEntry, TableRowActionProps, TableRowActions } from "../hooks/use-row-actions";
import type { RowSelectionView } from "../hooks/use-row-selection";
import type { RenderedRow } from "../hooks/use-table-rows";
import { ActionButton } from "./action-button";

/**
 * `favorite`: a star — outlined, and shown only with the row hovered, until
 * the row's `favorite` property (or the one `params.property` names) is
 * true; filled, and always in view, from then on. A press asks for the
 * other state: `row-action` with `detail: { active }`.
 */
export function FavoriteAction({ row, params, act }: TableRowActionProps) {
  const property = typeof params.property === "string" ? params.property : "favorite";
  const active = row[property] === true;
  return (
    <Button
      type="text"
      size="small"
      icon={active ? <StarFilled /> : <StarOutlined />}
      onClick={() => act({ active: !active })}
      aria-label="Favorite"
      aria-pressed={active}
      title={active ? "Remove from favorites" : "Add to favorites"}
      className="ww-table__favorite"
      data-active={active}
      // What it says is true of the row as it is: it stays in view without a hover.
      data-pinned={active}
    />
  );
}

/**
 * `button`: an action the page describes (`params: { id, label, icon?,
 * danger?, confirm?, pinned? }`) — its icon, named and tipped by its label.
 * A press tells the page which button it was: `row-action` with `detail: { id }`.
 */
export function ButtonAction({ params, act }: TableRowActionProps) {
  const button = useActionButton(rowButtonSchema, params);
  return button === undefined ? null : <ActionButton {...button} compact onAct={() => act({ id: button.id })} />;
}

/** The actions every antd table has; a host's own are laid over them by name. */
export const STANDARD_ROW_ACTIONS: TableRowActions = {
  favorite: FavoriteAction,
  button: ButtonAction,
};

/** The standard actions with the host's over them — made once, where the table is made. */
export function rowActionsOf(own: TableRowActions | undefined): TableRowActions {
  return own === undefined ? STANDARD_ROW_ACTIONS : { ...STANDARD_ROW_ACTIONS, ...own };
}

/**
 * The header over the actions: a name for a screen reader — and, when rows
 * are selected with checkboxes, the checkbox for every row the table holds:
 * checked when all are selected, half when some are.
 */
export function RowActionsTitle({ selection }: { selection?: RowSelectionView | undefined }) {
  return (
    <>
      {selection === undefined ? null : (
        <span className="ww-table__row-select" data-testid="table-select-all" data-held={selection.held}>
          <Checkbox
            checked={selection.held === "all"}
            indeterminate={selection.held === "some"}
            // A table that holds no row has none to select.
            disabled={selection.empty}
            onChange={selection.toggleAll}
            aria-label="Select all rows"
          />
        </span>
      )}
      <span className="ww-table__actions-title">Row actions</span>
    </>
  );
}

export interface RowActionsCellProps {
  entries: RowActionEntry[];
  rendered: RenderedRow;
  act: (name: string, rendered: RenderedRow, detail?: Record<string, unknown>) => void;
  /** The row selection, when rows are selected with checkboxes: this row's stands before its actions. */
  selection?: RowSelectionView | undefined;
}

export function RowActionsCell({ entries, rendered, act, selection }: RowActionsCellProps) {
  return (
    <span className="ww-table__row-actions" data-testid="table-row-actions">
      {selection === undefined ? null : (
        <span
          className="ww-table__row-select"
          data-testid="table-row-select"
          data-row-selected={selection.isSelected(rendered.key)}
        >
          <Checkbox
            checked={selection.isSelected(rendered.key)}
            // Shift held: every row from the last one pressed to this one.
            onChange={(event) => selection.toggle(rendered.key, event.nativeEvent.shiftKey)}
            aria-label={`Select row ${rendered.key}`}
          />
        </span>
      )}
      {entries.map(({ key, name, Action, params }) => (
        <span key={key} className="ww-table__row-action" data-testid="table-row-action" data-name={name}>
          <Action
            row={rendered.row}
            rowKey={rendered.key}
            params={params}
            act={(detail) => act(name, rendered, detail)}
          />
        </span>
      ))}
    </span>
  );
}
