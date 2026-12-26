/**
 * The CUSTOMIZE BAR — render-only (doc/ADR/0026-customization-ux.md): everything a person does to the page's layout
 * in ONE bar above it, read left to right as a sentence — "View: Compact [Shared] ⋯ · Customizing for: Only me ·
 * Edit layout" —, and while the layout is being edited a banner under it that says what is edited, who sees it,
 * how many changes are unsaved, and offers Save and Discard. What is done with a view or the page file happens in a
 * dialog, what succeeded is confirmed in a toast, and nothing is thrown away without asking.
 *
 * The logic is @wirework/builder's hooks' (usePageToolbar, usePageViews, usePageExport, usePageImport,
 * usePageInstructions); what is the
 * screen's — toasts, questions, the clipboard, the keyboard's place — is useCustomizeUi's. Every word is in
 * `customize-texts.ts`, which a host overrides through `texts`.
 */
import { useId, useMemo } from "react";
import {
  CodeOutlined,
  CopyOutlined,
  DragOutlined,
  EditOutlined,
  EllipsisOutlined,
  ExportOutlined,
  ImportOutlined,
  LockOutlined,
  PlusOutlined,
  RobotOutlined,
} from "@ant-design/icons";
import {
  Breadcrumb,
  Button,
  Divider,
  Dropdown,
  Flex,
  Input,
  Select,
  Tag,
  Tooltip,
  Typography,
  type MenuProps,
} from "antd";
import type {
  AudienceOption,
  PageExportState,
  PageImportState,
  PageInstructionsState,
  PageStructureState,
  PageToolbarState,
  PageViewsState,
} from "@wirework/builder";
import {
  audienceHintText,
  audienceText,
  counted,
  filled,
  kindText,
  structureProblemText,
  textsOf,
  type CustomizeTexts,
  type CustomizeTextsInput,
} from "./customize-texts";
import { ExportDialog, ImportDialog, InstructionsDialog } from "./page-file-dialogs";
import { useCustomizeUi, type CustomizeUi } from "./use-customize-ui";
import { ViewDialog } from "./view-dialog";
import { ActionLabel, ViewSwitcher } from "./view-switcher";

export interface CustomizeBarProps {
  toolbar: PageToolbarState;
  /** The page's views; without them the bar has no view switcher (a host with one layout per page). */
  views?: PageViewsState | undefined;
  /** The page as a file — offered under "Admin" in the view's menu when given (in a menu of its own without views). */
  exporting?: PageExportState | undefined;
  importing?: PageImportState | undefined;
  /** The instructions for an AI agent that is to change the page — offered beside the page's file when given. */
  instructing?: PageInstructionsState | undefined;
  /**
   * The page's structure as text (doc/ADR/0033-page-structure-as-text.md): the banner's Copy and "Edit by drag and
   * drop" while the edit shows it, "Edit as text" while it shows the page. The text itself is `PageStructure`'s,
   * around the page.
   */
  structure?: PageStructureState | undefined;
  /** The words, over the defaults (English) — the labels one by one. */
  texts?: CustomizeTextsInput | undefined;
}

/** The audience's words — the option's, or the bare value for one nobody listed. */
const audienceWords = (toolbar: PageToolbarState, texts: CustomizeTexts): string => {
  const current = toolbar.audience.options.find((option) => option.value === toolbar.audience.value);
  return current === undefined ? toolbar.audience.value : audienceText(current, texts);
};

/**
 * WHO the page is customized for: Only me, Everyone, a role — each with a line saying what it means — and "Add a
 * role". For somebody who may not edit it says "Showing as": they only look at the page as that audience sees it.
 */
function AudienceSelect({ toolbar, texts, ui }: { toolbar: PageToolbarState; texts: CustomizeTexts; ui: CustomizeUi }) {
  const id = useId();
  const { audience, newRole, editLock } = toolbar;
  const hint = (option: AudienceOption) =>
    option.lock === undefined ? audienceHintText(option, texts) : texts.overlayLocks[option.lock];
  return (
    <span className="ww-customize-audience" data-testid="edit-target" data-audience={audience.value}>
      <label htmlFor={id} className="ww-customize-label">
        {editLock === "permission" ? texts.labels.audienceViewOnly : texts.labels.audience}
      </label>
      <Select
        id={id}
        data-testid="edit-audience"
        className="ww-customize-audience-select"
        popupMatchSelectWidth={false}
        value={audience.value}
        onChange={(value) => ui.guarded(() => audience.choose(value))}
        // The label is the plain words: what the box shows, what a screen reader and a search read.
        options={audience.options.map((option) => ({
          value: option.value,
          disabled: option.lock !== undefined,
          title: audienceText(option, texts),
          label: audienceText(option, texts),
          hint: hint(option),
        }))}
        optionRender={(option) => (
          <span className="ww-customize-option-block" data-testid="audience-option" data-audience={option.value}>
            <span>{option.label}</span>
            <span className="ww-customize-quiet ww-customize-hint">{option.data.hint}</span>
          </span>
        )}
        popupRender={(menu) =>
          newRole === undefined ? (
            menu
          ) : (
            <>
              {menu}
              <Divider className="ww-customize-popup-divider" />
              <div className="ww-customize-add-role">
                <Input
                  data-testid="add-role"
                  size="small"
                  prefix={<PlusOutlined />}
                  placeholder={texts.addRole}
                  aria-label={texts.addRole}
                  aria-invalid={newRole.problem !== undefined}
                  status={newRole.problem === undefined ? "" : "error"}
                  value={newRole.name}
                  // The list must not take the keys typed here (antd's Select listens for them) — but Escape
                  // still closes it, as it does anywhere in the list.
                  onKeyDown={(event) => {
                    if (event.key !== "Escape") event.stopPropagation();
                  }}
                  onChange={(event) => newRole.change(event.target.value)}
                  onPressEnter={newRole.add}
                />
                {newRole.problem === undefined ? null : (
                  <Typography.Text type="danger" className="ww-customize-hint" data-testid="add-role-problem">
                    {newRole.problem}
                  </Typography.Text>
                )}
              </div>
            </>
          )
        }
      />
    </span>
  );
}

/**
 * While the layout is edited: what, who sees it, how many changes are unsaved — and Save and Discard, always in
 * view. When the view shown is not the audience's own, it says that Save makes one: the copy is no surprise.
 */
function EditBanner({
  toolbar,
  views,
  structure,
  texts,
  ui,
}: {
  toolbar: PageToolbarState;
  views: PageViewsState | undefined;
  structure: PageStructureState | undefined;
  texts: CustomizeTexts;
  ui: CustomizeUi;
}) {
  const { labels } = texts;
  const { pendingChanges } = toolbar;
  const shown = views?.shown;
  const problem = structure?.problem;
  const makesCopy = shown !== undefined && views?.canRename === false && toolbar.audience.value !== "everyone";
  return (
    <div
      id={ui.bannerId}
      tabIndex={-1}
      className="ww-customize-banner"
      role="region"
      aria-label={labels.banner}
      data-testid="edit-banner"
    >
      <EditOutlined className="ww-customize-banner-icon" />
      <span className="ww-customize-banner-text">
        <strong>{shown === undefined ? labels.editingLayout : filled(labels.editingView, { view: shown.name })}</strong>{" "}
        {shown === undefined ? null : <Tag className="ww-customize-kind">{kindText(shown, texts)}</Tag>}{" "}
        <span>· {filled(labels.seenBy, { audience: audienceWords(toolbar, texts) })}</span>
      </span>
      <span className="ww-customize-banner-count" data-testid="pending-changes" aria-live="polite">
        {pendingChanges === 0 ? labels.noChanges : counted(pendingChanges, labels.unsaved, labels.unsavedMany)}
      </span>
      <span className="ww-customize-banner-actions">
        {structure === undefined ? null : structure.open ? (
          <>
            <Button icon={<CopyOutlined />} data-testid="page-structure-copy" onClick={() => ui.copy(structure.text)}>
              {labels.copy}
            </Button>
            {/* Outlined in the accent: seen before Copy and Discard, while Save stays the one filled button. */}
            <Button
              color="primary"
              variant="outlined"
              icon={<DragOutlined />}
              data-testid="page-structure-back"
              onClick={ui.leaveStructure}
            >
              {labels.goBack}
            </Button>
          </>
        ) : (
          <Button icon={<CodeOutlined />} data-testid="page-structure-show" onClick={structure.show}>
            {labels.showStructure}
          </Button>
        )}
        <Button data-testid="page-cancel" onClick={() => ui.guarded(toolbar.cancel)}>
          {labels.discard}
        </Button>
        <Button
          type="primary"
          data-testid="page-save"
          disabled={problem !== undefined}
          {...(problem === undefined ? {} : { "aria-describedby": structure?.problemId })}
          onClick={toolbar.save}
        >
          {pendingChanges === 0 ? labels.done : labels.saveChanges}
        </Button>
      </span>
      {/* Always there while the text is: a line that comes and goes is not announced when it comes. */}
      {structure?.open === true ? (
        <span
          id={structure.problemId}
          className="ww-structure-problem"
          data-testid="page-structure-problem"
          role="status"
        >
          {problem === undefined ? null : structureProblemText(problem, texts)}
        </span>
      ) : null}
      {makesCopy ? (
        <span className="ww-customize-banner-note" data-testid="edit-banner-note">
          {labels.makesCopy}
        </span>
      ) : null}
    </div>
  );
}

export function CustomizeBar({
  toolbar,
  views,
  exporting,
  importing,
  instructing,
  structure,
  texts,
}: CustomizeBarProps) {
  // The same words object while the host's are the same: what the hooks build from it keeps its identity.
  const words = useMemo(() => textsOf(texts), [texts]);
  const { labels } = words;
  const ui = useCustomizeUi(toolbar, views, words, structure);
  const engineId = useId();
  const lockId = useId();
  const { crumbs, engineChoice, engine, hasPage, editing, editLock } = toolbar;
  const last = crumbs.length - 1;
  const editReason = editLock === undefined ? undefined : words.editLocks[editLock];

  const fileLock = (lock: PageExportState["editLock"]): string | undefined =>
    lock === undefined ? undefined : words.editLocks[lock];
  const pageItems: MenuProps["items"] = [
    ...(exporting === undefined
      ? []
      : [
          {
            key: "export",
            icon: <ExportOutlined />,
            disabled: !exporting.canExport,
            label: (
              <ActionLabel testId="page-export-open" text={labels.exportPage} reason={fileLock(exporting.editLock)} />
            ),
            onClick: exporting.open,
          },
        ]),
    ...(importing === undefined
      ? []
      : [
          {
            key: "import",
            icon: <ImportOutlined />,
            disabled: !importing.canImport,
            label: (
              <ActionLabel testId="page-import-open" text={labels.importPage} reason={fileLock(importing.editLock)} />
            ),
            onClick: () => ui.endingEdit(importing.open),
          },
        ]),
    ...(instructing === undefined
      ? []
      : [
          {
            key: "instructions",
            icon: <RobotOutlined />,
            disabled: !instructing.canExport,
            label: (
              <ActionLabel
                testId="page-ai-open"
                text={labels.exportInstructions}
                reason={fileLock(instructing.editLock)}
              />
            ),
            onClick: instructing.open,
          },
        ]),
  ];

  return (
    <section
      className="ww-customize"
      data-testid="layout-toolbar"
      data-mode={editing ? "editing" : "view"}
      aria-label={labels.section}
    >
      {ui.toastHolder}
      {ui.modalHolder}
      {ui.guardHolder}
      {/* Inside a container (doc/ADR/0009-containers.md): the way back up, a crumb per layout. */}
      {crumbs.length > 1 ? (
        <Breadcrumb
          data-testid="layout-crumbs"
          items={crumbs.map((crumb, index) => ({
            title:
              index === last ? (
                <span data-testid="layout-crumb">{crumb.label}</span>
              ) : (
                <Button
                  type="link"
                  size="small"
                  data-testid="layout-crumb"
                  className="ww-customize-crumb"
                  onClick={() => ui.keepingEdit(() => toolbar.goTo?.(crumb.at))}
                >
                  {crumb.label}
                </Button>
              ),
          }))}
        />
      ) : null}
      <Flex wrap gap="middle" align="center" className="ww-customize-row">
        {views === undefined ? null : <ViewSwitcher views={views} texts={words} ui={ui} admin={pageItems} />}
        <span className="ww-customize-spacer" />
        <AudienceSelect toolbar={toolbar} texts={words} ui={ui} />
        {/* The layout engine is a choice only while the layout is empty; then it is a fact, said quietly. */}
        {engineChoice ? (
          <span className="ww-customize-engine">
            <label htmlFor={engineId} className="ww-customize-label">
              {labels.layout}
            </label>
            <Select
              id={engineId}
              data-testid="engine-select"
              className="ww-customize-engine-select"
              placeholder={labels.chooseLayout}
              {...(engineChoice.chosen === undefined ? {} : { value: engineChoice.chosen })}
              onChange={(name: string) => ui.guarded(() => toolbar.selectEngine(name))}
              options={engineChoice.engines.map((name) => ({ value: name, label: name }))}
            />
          </span>
        ) : (
          <Tooltip title={labels.engineTip}>
            <span className="ww-customize-quiet ww-customize-engine-name" data-testid="engine">
              {engine ?? "—"}
            </span>
          </Tooltip>
        )}
        {hasPage && !editing ? (
          <span className="ww-customize-edit">
            <Button
              id={ui.editId}
              type="primary"
              icon={<EditOutlined />}
              data-testid="page-edit"
              disabled={editLock !== undefined}
              {...(editReason === undefined ? {} : { "aria-describedby": lockId })}
              onClick={toolbar.edit}
            >
              {labels.edit}
            </Button>
            {/* Why it is locked, IN SIGHT: a disabled button takes no focus, so a tip it could show is never read. */}
            {editReason === undefined ? null : (
              <span id={lockId} className="ww-customize-quiet ww-customize-lock" data-testid="edit-lock-reason">
                <LockOutlined /> {editReason}
              </span>
            )}
          </span>
        ) : null}
        {/* With views, the page's file is the "Admin" submenu of the view's menu; a bar without views keeps its own. */}
        {views !== undefined || pageItems.length === 0 ? null : (
          <Dropdown menu={{ items: pageItems }} trigger={["click"]} placement="bottomRight">
            <Button icon={<EllipsisOutlined />} data-testid="page-actions" aria-label={labels.pageActions} />
          </Dropdown>
        )}
      </Flex>
      {editing ? <EditBanner toolbar={toolbar} views={views} structure={structure} texts={words} ui={ui} /> : null}
      {views === undefined ? null : (
        <ViewDialog views={views} audience={audienceWords(toolbar, words)} texts={words} ui={ui} />
      )}
      {exporting === undefined ? null : <ExportDialog state={exporting} texts={words} ui={ui} />}
      {importing === undefined ? null : <ImportDialog state={importing} texts={words} ui={ui} />}
      {instructing === undefined ? null : <InstructionsDialog state={instructing} texts={words} ui={ui} />}
    </section>
  );
}
