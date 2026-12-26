/**
 * The VIEW SWITCHER — render-only (doc/ADR/0026-customization-ux.md): the list of the page's views, searched and
 * grouped by whose they are, the shown one marked with its kind, and ONE menu behind three dots of what can be done
 * with it — save a copy, rename, share, import, delete —, each action that cannot be used saying why in a line under
 * it. What an administrator does with the page as a file — export, import — is the same menu's "Admin" submenu.
 */
import { useId } from "react";
import {
  DeleteOutlined,
  EditOutlined,
  EllipsisOutlined,
  ImportOutlined,
  SaveOutlined,
  ShareAltOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { Button, Dropdown, Select, Tag, Tooltip, type MenuProps } from "antd";
import type { PageViewChoice, PageViewKind, PageViewsState } from "@wirework/builder";
import { kindText, type CustomizeTexts } from "./customize-texts";
import type { CustomizeUi } from "./use-customize-ui";

const KIND_COLORS: Record<PageViewKind, string> = { base: "default", role: "purple", user: "blue" };

/** A view's kind as a chip: the same in the list and beside the shown one. */
function KindTag({ view, texts, testId }: { view: PageViewChoice; texts: CustomizeTexts; testId?: string }) {
  return (
    <Tag
      className="ww-customize-kind"
      color={KIND_COLORS[view.kind]}
      {...(testId === undefined ? {} : { "data-testid": testId })}
    >
      {kindText(view, texts)}
    </Tag>
  );
}

/**
 * An action of a menu: its words, and — when it cannot be used — why, in a line under them that keeps its own
 * colour (a disabled item fades everything in it; the reason must stay readable).
 */
export function ActionLabel({ testId, text, reason }: { testId: string; text: string; reason: string | undefined }) {
  return (
    <span className="ww-customize-action" data-testid={testId}>
      <span>{text}</span>
      {reason === undefined ? null : (
        <span className="ww-customize-action-reason" data-testid={`${testId}-reason`}>
          {reason}
        </span>
      )}
    </span>
  );
}

export interface ViewSwitcherProps {
  views: PageViewsState;
  texts: CustomizeTexts;
  ui: CustomizeUi;
  /** What an administrator does with the page itself — its file: the menu's "Admin" submenu, absent with none. */
  admin?: MenuProps["items"] | undefined;
}

export function ViewSwitcher({ views, texts, ui, admin }: ViewSwitcherProps) {
  const id = useId();
  const reasonId = useId();
  const { labels } = texts;
  const { shown, viewsLock, editLock, canManage, canRename, canRemove, canShare } = views;
  const choiceLock = viewsLock === undefined ? undefined : texts.viewsLocks[viewsLock];
  const manageLock = editLock === undefined ? undefined : texts.editLocks[editLock];
  /** Rename and Delete: the permission first; then whether the view is the audience's own. */
  const ownLock = manageLock ?? (canRename ? undefined : texts.notOwnView);
  const noView = canShare ? undefined : texts.problems["no-view"];

  const group = (kind: PageViewKind) => ({
    label: texts.groups[kind],
    title: texts.groups[kind],
    options: views.views
      .filter((view) => view.kind === kind)
      .map((view) => ({
        value: view.name,
        // antd puts a string label into the option's title; a node needs the name given as one.
        title: view.name,
        label: (
          <span className="ww-customize-option">
            <span>{view.name}</span>
            <KindTag view={view} texts={texts} />
          </span>
        ),
      })),
  });

  const items: MenuProps["items"] = [
    {
      key: "save-as",
      icon: <SaveOutlined />,
      disabled: !canManage || !canShare,
      label: <ActionLabel testId="view-save-as" text={labels.saveAs} reason={manageLock ?? noView} />,
      // The copy takes along what was changed — and an open edit then ends.
      onClick: () => ui.keepingEdit(views.openSaveAs),
    },
    {
      key: "rename",
      icon: <EditOutlined />,
      disabled: !canRename,
      label: <ActionLabel testId="view-rename" text={labels.rename} reason={ownLock} />,
      onClick: views.openRename,
    },
    {
      key: "share",
      icon: <ShareAltOutlined />,
      disabled: !canShare,
      label: <ActionLabel testId="view-share" text={labels.share} reason={noView} />,
      onClick: views.openShare,
    },
    {
      key: "import",
      icon: <ImportOutlined />,
      disabled: !canManage,
      label: <ActionLabel testId="view-import" text={labels.importView} reason={manageLock} />,
      // An imported view is shown at once: an open edit ends — asked first when it holds changes, and ended then.
      onClick: () => ui.endingEdit(views.openImport),
    },
    { type: "divider" },
    {
      key: "delete",
      icon: <DeleteOutlined />,
      danger: true,
      disabled: !canRemove,
      label: <ActionLabel testId="view-delete" text={labels.deleteView} reason={ownLock} />,
      onClick: ui.confirmDelete,
    },
    // The page itself, one level down: not what a person does with a view, and not for everybody.
    ...(admin === undefined || admin.length === 0
      ? []
      : [
          { type: "divider" as const },
          {
            key: "admin",
            icon: <ToolOutlined />,
            label: <span data-testid="view-admin">{labels.admin}</span>,
            children: admin,
          },
        ]),
  ];

  return (
    <div className="ww-customize-views" data-testid="page-views">
      <label htmlFor={id} className="ww-customize-label">
        {labels.view}
      </label>
      <Tooltip title={choiceLock}>
        <span {...(choiceLock === undefined ? {} : { "data-reason": choiceLock })}>
          <Select
            id={id}
            data-testid="page-view-select"
            {...(shown === undefined ? {} : { "data-kind": shown.kind })}
            className="ww-customize-view-select"
            placeholder={labels.chooseView}
            showSearch={{ optionFilterProp: "title" }}
            popupMatchSelectWidth={false}
            disabled={viewsLock !== undefined}
            {...(choiceLock === undefined ? {} : { "aria-describedby": reasonId })}
            {...(shown === undefined ? {} : { value: shown.name })}
            onChange={(name: string) => ui.guarded(() => views.select(name))}
            options={(["base", "role", "user"] as const).map(group).filter((entry) => entry.options.length > 0)}
          />
        </span>
      </Tooltip>
      {/* Why the list is locked, for a screen reader too: a disabled box shows no tip to the keyboard. */}
      {choiceLock === undefined ? null : (
        <span id={reasonId} className="ww-visually-hidden">
          {choiceLock}
        </span>
      )}
      {shown === undefined ? null : <KindTag view={shown} texts={texts} testId="page-view-kind" />}
      <Dropdown menu={{ items }} trigger={["click"]} placement="bottomLeft">
        {/* Three dots and no word: its name is for a screen reader. */}
        <Button icon={<EllipsisOutlined />} data-testid="view-actions" aria-label={labels.viewActions} />
      </Dropdown>
    </div>
  );
}
