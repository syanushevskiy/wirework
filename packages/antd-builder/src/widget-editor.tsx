/**
 * Widget editor — ONLY presentation (logic in use-widget-editor). The
 * shared widget form prefilled from a placed cell, in a panel the host
 * places above the page (it opens from the cell's edit-mode chrome): the
 * page and its toolbar stay visible and reachable — nothing floats over
 * them. "Save widget" reports the collected bindings + settings and the
 * host records them in the page session. Editing for a ROLE
 * (doc/ADR/0012-roles.md) the hook offers the widget's TEMPLATES to pick
 * from: how a role's table gets its own wiring without touching wiring.
 */
import { useId } from "react";
import { Button, Card, Flex, Form, Select, Typography } from "antd";
import type { Store, WidgetBindings } from "@wirework/schema";
import type { ActionRegistry, AppearanceRegistry, PredicateRegistry } from "@wirework/engine";
import { useWidgetEditor, type EditableCell, type TemplateChoice, type WidgetSettings } from "@wirework/builder";
import { WidgetForm } from "./widget-form";
import { stillNeeded, widgetTitle } from "./widget-words";

export interface WidgetEditorProps {
  cell: EditableCell;
  store: Store;
  actions: ActionRegistry;
  /** The checks a condition may pick; the standard ones alone when absent. */
  predicates?: PredicateRegistry | undefined;
  /** The animations a conditional widget may pick; the standard ones alone when absent. */
  appearances?: AppearanceRegistry | undefined;
  /** Editing a user's own view: settings only, inputs, reactions and conditions read-only. */
  bindingsLocked: boolean;
  /** The cell's templates to pick from, when the editing hook offers them (a role's `view` for the cell). */
  templates?: TemplateChoice | undefined;
  onSave: (cell: EditableCell, bindings: WidgetBindings, settings: WidgetSettings) => void;
  onCancel: () => void;
}

export function WidgetEditor({
  cell,
  store,
  actions,
  predicates,
  appearances,
  bindingsLocked,
  templates,
  onSave,
  onCancel,
}: WidgetEditorProps) {
  const { form, canSave, save } = useWidgetEditor({ cell, store, actions, predicates, appearances, onSave });
  const neededId = useId();
  const needed = stillNeeded(form.missing);

  return (
    <Card
      size="small"
      className="ww-builder"
      data-testid="widget-editor"
      data-cell={cell.key}
      title={
        <Typography.Title level={4} className="ww-add-title">
          Edit {widgetTitle(cell.widget)} <Typography.Text code>{cell.key}</Typography.Text>
        </Typography.Title>
      }
    >
      <Typography.Paragraph className="ww-add-quiet">
        Your changes join the layout you are editing — save the layout to keep them.
      </Typography.Paragraph>
      <Form layout="vertical" component="div" size="small">
        <Flex vertical gap="middle">
          {templates ? (
            <Form.Item label="Template">
              <Select
                data-testid="cell-template"
                className="ww-builder-field"
                value={templates.chosen}
                onChange={templates.choose}
                options={templates.names.map((name) => ({ value: name, label: name }))}
              />
            </Form.Item>
          ) : null}
          <WidgetForm form={form} bindingsLocked={bindingsLocked} />
          {/* What is still needed — always there, so a change of it is announced, and Save's description. */}
          <Flex gap="small" justify="end" align="center" wrap className="ww-add-footer">
            <span id={neededId} className="ww-add-quiet" data-testid="widget-save-missing" aria-live="polite">
              {needed ?? ""}
            </span>
            <Button data-testid="widget-cancel" onClick={onCancel}>
              Cancel
            </Button>
            <Button
              type="primary"
              data-testid="widget-save"
              disabled={!canSave}
              aria-describedby={neededId}
              onClick={save}
            >
              Save widget
            </Button>
          </Flex>
        </Flex>
      </Form>
    </Card>
  );
}
