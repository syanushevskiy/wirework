/**
 * The PAGE FILE dialogs — render-only (doc/ADR/0026-customization-ux.md, doc/ADR/0011-pages-as-code.md): Export,
 * the whole shared page as one file to copy or download; Import, a file another admin exported dropped or pasted,
 * what it holds said BEFORE anything changes, and a button that says plainly that it replaces the shared page.
 */
import { CopyOutlined, DownloadOutlined, InboxOutlined } from "@ant-design/icons";
import { Alert, Button, Flex, Input, Modal, Typography, Upload } from "antd";
import type { PageExportState, PageImportState } from "@wirework/builder";
import { filled, type CustomizeTexts } from "./customize-texts";
import type { CustomizeUi } from "./use-customize-ui";

interface DialogProps<State> {
  state: State;
  texts: CustomizeTexts;
  ui: CustomizeUi;
}

export function ExportDialog({ state, texts, ui }: DialogProps<PageExportState>) {
  const { labels } = texts;
  const { panel } = state;
  return (
    <Modal
      open={panel !== undefined}
      title={labels.exportTitle}
      onCancel={state.close}
      destroyOnHidden
      width={640}
      footer={
        <Flex gap="small" justify="end" wrap>
          <Button data-testid="page-export-close" onClick={state.close}>
            {labels.close}
          </Button>
          <Button icon={<CopyOutlined />} data-testid="page-export-copy" onClick={() => ui.copy(panel?.text ?? "")}>
            {labels.copy}
          </Button>
          <Button
            type="primary"
            icon={<DownloadOutlined />}
            data-testid="page-export-download"
            onClick={state.download}
          >
            {filled(labels.downloadFile, { file: panel?.fileName ?? "" })}
          </Button>
        </Flex>
      }
    >
      <div className="ww-customize-dialog" data-testid="page-export-panel">
        <Typography.Paragraph>{texts.notes.exportPage}</Typography.Paragraph>
        <Input.TextArea
          data-testid="page-export-json"
          className="ww-builder-mono"
          aria-label={labels.exportFile}
          rows={10}
          readOnly
          value={panel?.text ?? ""}
        />
      </div>
    </Modal>
  );
}

export function ImportDialog({ state, texts, ui }: DialogProps<PageImportState>) {
  const { labels } = texts;
  const { panel } = state;
  const summary = panel?.summary;
  const listed = (names: readonly string[]): string => (names.length === 0 ? labels.none : names.join(", "));
  return (
    <Modal
      open={panel !== undefined}
      title={labels.importTitle}
      onCancel={state.close}
      destroyOnHidden
      width={640}
      footer={
        <Flex gap="small" justify="end">
          <Button data-testid="page-import-close" onClick={state.close}>
            {labels.cancel}
          </Button>
          <Button
            type="primary"
            danger
            data-testid="page-import-apply"
            disabled={summary === undefined}
            onClick={state.apply}
          >
            {labels.replacePage}
          </Button>
        </Flex>
      }
    >
      <div className="ww-customize-dialog" data-testid="page-import-panel">
        <Typography.Paragraph>{texts.notes.importPage}</Typography.Paragraph>
        <Upload.Dragger
          accept=".json,application/json"
          showUploadList={false}
          data-testid="page-import-choose"
          beforeUpload={(file) => ui.readFile(file, state.setText)}
        >
          <p className="ant-upload-drag-icon">
            <InboxOutlined />
          </p>
          <p className="ant-upload-text">{labels.dropPage}</p>
        </Upload.Dragger>
        <label className="ww-customize-field">
          <span>{labels.pasteText}</span>
          <Input.TextArea
            data-testid="page-import-json"
            className="ww-builder-mono"
            rows={6}
            value={panel?.text ?? ""}
            onChange={(event) => state.setText(event.target.value)}
          />
        </label>
        {panel?.problem === undefined ? null : (
          <Alert type="error" showIcon data-testid="page-import-problem" title={panel.problem} />
        )}
        {summary === undefined ? null : (
          <Alert
            type="info"
            showIcon
            data-testid="page-import-summary"
            title={filled(labels.summary, {
              views: listed(summary.views),
              roles: listed(summary.roles),
              widgets: String(summary.widgets),
            })}
            description={
              summary.warnings.length === 0 ? undefined : (
                <ul data-testid="page-import-warnings">
                  {summary.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )
            }
          />
        )}
      </div>
    </Modal>
  );
}
