/**
 * ADD A WIDGET — render-only (logic in use-widget-builder; doc/ADR/0026-customization-ux.md "Adding a widget"). One
 * card, two steps read top to bottom: **1 · Choose a widget** — a catalog searched or shown whole, each card a live
 * preview under the widget's name in plain words, CLOSED AT ONCE by a pick —, then **2 · Set it up** — the chosen widget as a card with
 * Change, and the form in plain sections. At the foot, **Add to page**: while it cannot be pressed the line beside
 * it says what is still needed (and is its description), a lock is an alert at the top in words, and an added
 * widget is confirmed in a toast.
 */
import { useId } from "react";
import { CheckCircleOutlined, PlusOutlined, SwapOutlined } from "@ant-design/icons";
import { Alert, Button, Card, Flex, Form, message, Tag, Typography } from "antd";
import type { Store, WidgetBindings } from "@wirework/schema";
import type {
  ActionRegistry,
  AppearanceRegistry,
  ContractRegistry,
  PredicateRegistry,
  WidgetRegistry,
} from "@wirework/engine";
import { useWidgetBuilder, type AddLock, type WidgetSettings } from "@wirework/builder";
import { WidgetPreview } from "@wirework/react";
import { WidgetForm } from "./widget-form";
import { WidgetPalette } from "./widget-palette";
import { usePickFocus } from "./use-pick-focus";
import { stillNeeded, TOAST, widgetTitle } from "./widget-words";

export const DEFAULT_ADD_LOCK_TEXTS: Record<AddLock, string> = {
  permission: "Your permissions do not include changing pages.",
  editing: "Save or discard the layout you are editing to add widgets.",
  "user-view":
    "You are customizing for “Only me” — a new widget goes on the shared page. Choose “Everyone” under Customizing for to add one.",
};

export interface WidgetBuilderProps {
  registry: WidgetRegistry;
  contracts: ContractRegistry;
  store: Store;
  actions: ActionRegistry;
  /** The checks a condition may pick (doc/ADR/0008-conditions.md); the standard ones alone when absent. */
  predicates?: PredicateRegistry | undefined;
  /** The animations a conditional widget may pick; the standard ones alone when absent. */
  appearances?: AppearanceRegistry | undefined;
  /** The page widgets are added to — where the input ports' suggested paths start. */
  page: string;
  /** Why Add is not offered right now (an open page edit, a user's own view); undefined when it is. */
  addLock?: AddLock | undefined;
  /** The words for the lock codes; the defaults are English. */
  lockTexts?: Partial<Record<AddLock, string>> | undefined;
  onAdd: (widgetType: string, bindings: WidgetBindings, settings: WidgetSettings) => void;
}

/** A step's title: a heading a screen reader's heading keys find, under the card's own. */
function StepTitle({ id, children }: { id: string; children: string }) {
  return (
    <Typography.Title level={5} id={id} className="ww-add-step-title">
      {children}
    </Typography.Title>
  );
}

export function WidgetBuilder({
  registry,
  contracts,
  store,
  actions,
  predicates,
  appearances,
  page,
  addLock,
  lockTexts,
  onAdd,
}: WidgetBuilderProps) {
  const { widgetType, selectWidget, form, search, addDisabled, add } = useWidgetBuilder({
    registry,
    contracts,
    store,
    actions,
    predicates,
    appearances,
    page,
    onAdd,
    addLock,
    titleOf: widgetTitle,
  });
  const [toast, toastHolder] = message.useMessage();
  const { chosenRef, pick } = usePickFocus(selectWidget);
  const chooseId = useId();
  const setupId = useId();
  const neededId = useId();
  const lockId = useId();
  const lockText = addLock === undefined ? undefined : (lockTexts?.[addLock] ?? DEFAULT_ADD_LOCK_TEXTS[addLock]);
  const chosen = widgetType === "" ? undefined : registry.get(widgetType);
  const title = widgetTitle(widgetType);
  /** Why Add cannot be pressed, in one line — the first thing to do about it; the lock says its own. */
  const needed =
    addLock !== undefined ? undefined : chosen === undefined ? "Choose a widget first." : stillNeeded(form.missing);

  return (
    <Card
      size="small"
      className="ww-builder ww-add"
      data-testid="widget-builder"
      title={
        <Typography.Title level={4} className="ww-add-title">
          Add a widget
        </Typography.Title>
      }
    >
      {toastHolder}
      <Form layout="vertical" component="div" size="small">
        <Flex vertical gap="middle">
          {lockText === undefined ? null : (
            <Alert id={lockId} type="info" showIcon data-testid="add-widget-locked" title={lockText} />
          )}

          <section className="ww-add-step" aria-labelledby={chooseId}>
            <StepTitle id={chooseId}>1 · Choose a widget</StepTitle>
            <WidgetPalette search={search} selected={widgetType} onSelect={pick} />
          </section>

          <section className="ww-add-step" aria-labelledby={setupId}>
            <StepTitle id={setupId}>2 · Set it up</StepTitle>
            {chosen === undefined ? (
              <span className="ww-add-quiet" data-testid="widget-setup-empty">
                Choose a widget above — what it needs is asked here.
              </span>
            ) : (
              <>
                {/* The widget chosen, as a card: what it is, what it looks like — and the way to choose another. It
                    takes the focus at a pick: the catalog closed, and the picked card with it. */}
                <Card
                  ref={chosenRef}
                  tabIndex={-1}
                  size="small"
                  className="ww-add-chosen"
                  data-testid="widget-selected"
                  data-widget={widgetType}
                >
                  <Flex gap="middle" align="center" wrap>
                    <WidgetPreview definition={chosen} width={120} height={55} scale={0.6} />
                    <Flex vertical gap={2} className="ww-add-chosen-text">
                      <span>
                        <CheckCircleOutlined className="ww-add-chosen-icon" /> <strong>{title}</strong>{" "}
                        <Typography.Text code>{widgetType}</Typography.Text>{" "}
                        {chosen.kind === undefined || chosen.kind === widgetType ? null : <Tag>{chosen.kind}</Tag>}
                      </span>
                      {chosen.description ? <span className="ww-add-quiet">{chosen.description}</span> : null}
                    </Flex>
                    <Button icon={<SwapOutlined />} data-testid="widget-change" onClick={search.browse}>
                      Change
                    </Button>
                  </Flex>
                </Card>
                <WidgetForm form={form} />
              </>
            )}
          </section>

          {/* The foot: what is still needed — always there, so a change of it is announced — and Add, which it
              describes: a disabled button takes no focus, so its reason must be its description. */}
          <Flex gap="small" align="center" justify="end" wrap className="ww-add-footer">
            <span id={neededId} className="ww-add-quiet" data-testid="add-widget-missing" aria-live="polite">
              {needed ?? ""}
            </span>
            <Button
              type="primary"
              icon={<PlusOutlined />}
              data-testid="add-widget"
              disabled={addDisabled}
              // Its reason: the lock, when there is one — else what is still needed.
              aria-describedby={lockText === undefined ? neededId : lockId}
              onClick={() => {
                if (add()) void toast.success({ content: `Added “${title}” to the page`, className: TOAST });
              }}
            >
              Add to page
            </Button>
          </Flex>
        </Flex>
      </Form>
    </Card>
  );
}
