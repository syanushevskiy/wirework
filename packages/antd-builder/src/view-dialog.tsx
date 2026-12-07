/**
 * The VIEW DIALOG — render-only (doc/ADR/0026-customization-ux.md): one modal for what the views hook asks a person
 * for — a NAME (Save as, Rename), a FILE (Import) or nothing but a file to take away (Share). The field is focused
 * when it opens, Enter submits, Escape cancels, and a refusal is said under the field without closing anything.
 */
import { CopyOutlined, DownloadOutlined, InboxOutlined } from "@ant-design/icons";
import { Alert, Button, Flex, Input, Modal, Typography, Upload } from "antd";
import { downloadTextFile, type PageViewsState } from "@wirework/builder";
import { filled, viewProblemText, type CustomizeTexts } from "./customize-texts";
import type { CustomizeUi } from "./use-customize-ui";

export interface ViewDialogProps {
  views: PageViewsState;
  /** Who a new view is for, in words: "Only me", "Role: admin". */
  audience: string;
  texts: CustomizeTexts;
  ui: CustomizeUi;
}

export function ViewDialog({ views, audience, texts, ui }: ViewDialogProps) {
  const { labels } = texts;
  const { panel } = views;
  const kind = panel?.kind ?? "save-as";
  const problem = panel?.problem === undefined ? undefined : viewProblemText(panel.problem, texts);
  const fileName = `${views.page}.${panel?.name ?? "view"}.view.json`;
  const title = {
    "save-as": labels.saveAsTitle,
    rename: labels.renameTitle,
    import: labels.importViewTitle,
    share: filled(labels.shareTitle, { name: panel?.name ?? "" }),
  }[kind];
  const apply = {
    "save-as": labels.saveView,
    rename: labels.renameView,
    import: labels.importViewButton,
    share: labels.doneButton,
  }[kind];

  const footer =
    kind === "share" ? (
      <Flex gap="small" justify="end" wrap>
        <Button icon={<CopyOutlined />} data-testid="view-copy" onClick={() => ui.copy(panel?.text ?? "")}>
          {labels.copy}
        </Button>
        <Button
          icon={<DownloadOutlined />}
          data-testid="view-download"
          onClick={() => downloadTextFile(fileName, panel?.text ?? "")}
        >
          {labels.download}
        </Button>
        <Button type="primary" data-testid="view-apply" onClick={views.submit}>
          {apply}
        </Button>
      </Flex>
    ) : (
      <Flex gap="small" justify="end">
        <Button data-testid="view-cancel" onClick={views.close}>
          {labels.cancel}
        </Button>
        <Button type="primary" data-testid="view-apply" onClick={views.submit}>
          {apply}
        </Button>
      </Flex>
    );

  return (
    <Modal
      open={panel !== undefined}
      title={title}
      onCancel={views.close}
      footer={footer}
      destroyOnHidden
      width={kind === "share" || kind === "import" ? 640 : 440}
    >
      <div className="ww-customize-dialog" data-testid="page-view-panel" data-panel={kind}>
        {kind === "share" ? <Typography.Paragraph>{texts.notes.share}</Typography.Paragraph> : null}
        {kind === "import" ? (
          <>
            <Typography.Paragraph>{texts.notes.importView}</Typography.Paragraph>
            <Upload.Dragger
              accept=".json,application/json"
              showUploadList={false}
              data-testid="view-drop"
              beforeUpload={(file) => ui.readFile(file, views.setText)}
            >
              <p className="ant-upload-drag-icon">
                <InboxOutlined />
              </p>
              <p className="ant-upload-text">{labels.dropView}</p>
            </Upload.Dragger>
          </>
        ) : null}
        {kind === "share" ? null : (
          <label className="ww-customize-field">
            <span>{kind === "import" ? labels.nameOptional : labels.name}</span>
            <Input
              data-testid="view-name"
              autoFocus
              value={panel?.name ?? ""}
              status={problem === undefined ? "" : "error"}
              aria-invalid={problem !== undefined}
              onChange={(event) => views.setName(event.target.value)}
              onPressEnter={views.submit}
            />
          </label>
        )}
        {kind === "save-as" ? (
          <span className="ww-customize-quiet" data-testid="view-audience">
            {filled(labels.savedFor, { audience })}
          </span>
        ) : null}
        {kind === "import" || kind === "share" ? (
          <label className="ww-customize-field">
            <span>{kind === "import" ? labels.pasteText : labels.viewAsFile}</span>
            <Input.TextArea
              data-testid="view-json"
              className="ww-builder-mono"
              rows={kind === "share" ? 10 : 6}
              readOnly={kind === "share"}
              value={panel?.text ?? ""}
              onChange={(event) => views.setText(event.target.value)}
            />
          </label>
        ) : null}
        {problem === undefined ? null : <Alert type="error" showIcon data-testid="view-problem" title={problem} />}
      </div>
    </Modal>
  );
}
