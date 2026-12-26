/**
 * The ROW ACTIONS of the two antd tables (doc/ADR/0020-row-actions.md): the
 * cell at the start of a row that holds them — and the row's checkbox, when
 * rows are selected with checkboxes —, the header over it, and the three
 * STANDARD actions — `favorite`, a star, `button`, an icon the page
 * describes, and `menu`, three dots opening a menu of such actions — which a
 * host replaces by registering its own under the same
 * name (`createAntdTable({ rowActions })`).
 * Render-only: logic in useRowActions; WHEN an action shows is CSS.
 */
import { StarFilled, StarOutlined } from "@ant-design/icons";
import { Button, Checkbox, Popconfirm } from "antd";
import { rowButtonSchema } from "@wirework/widget-contracts";
import { useActionButton } from "../hooks/use-action-button";
import { useRowMenu } from "../hooks/use-more-menu";
import type { RowActionEntry, TableRowActionProps, TableRowActions } from "../hooks/use-row-actions";
import type { RowSelectionView } from "../hooks/use-row-selection";
import type { RenderedRow } from "../hooks/use-table-rows";
import { ActionButton, actionIcon } from "./action-button";
import { MoreMenu } from "./more-menu";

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

/**
 * `menu`: three dots that open a menu of actions the page describes
 * (`params: { items: [{ id, label, icon?, danger?, confirm? }], label?,
 * pinned? }`) — for what a row has no room to show as icons. The dots say
 * `label` ("More actions") under the pointer; a press opens the menu and a
 * press closes it, as does a press anywhere else. An item chosen tells the
 * page which: `row-action` with `detail: { id }` — after its question, when
 * it has one, asked where the dots are.
 */
export function MenuAction({ params, act }: TableRowActionProps) {
  const view = useRowMenu(params, act);
  if (view === undefined) return null;
  const { menu, asking } = view;
  return (
    <span className="ww-table__row-menu" data-testid="table-row-menu">
      <MoreMenu
        name={menu.label}
        tip={menu.label}
        items={menu.items.map(({ id, label, icon, danger }) => ({ key: id, label, icon: actionIcon(icon), danger }))}
        onChoose={view.choose}
        testId="table-row-menu-button"
        // In view while its question is asked too: the pointer has left the row to answer it.
        pinned={menu.pinned || asking !== undefined}
      />
      {/*
        The question hangs on a MARK laid over the dots, not on the dots: a press never lands on the mark (CSS), and
        a choice in the menu — which React brings up through the dots — is then no press of the question's own
        (it closed the question it had just opened).
      */}
      <Popconfirm
        title={asking?.confirm}
        open={asking !== undefined}
        okText="OK"
        cancelText="Cancel"
        onConfirm={view.confirm}
        onCancel={view.cancel}
        // A press anywhere else is "no".
        onOpenChange={(open) => (open ? undefined : view.cancel())}
      >
        <span className="ww-table__row-menu-mark" aria-hidden="true" />
      </Popconfirm>
    </span>
  );
}

/** The actions every antd table has; a host's own are laid over them by name. */
export const STANDARD_ROW_ACTIONS: TableRowActions = {
  favorite: FavoriteAction,
  button: ButtonAction,
  menu: MenuAction,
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
