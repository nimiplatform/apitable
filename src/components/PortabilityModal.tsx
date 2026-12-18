import { useState } from 'react';
import { ArrowDownUp, CheckCircle2, Download, Upload, X } from 'lucide-react';
import {
  exportDatasheetToCsv,
  exportWorkspaceToJson,
  importCsvIntoDatasheet,
  importWorkspaceFromJson,
} from '@/core/datasheet';
import type { UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet, WorkspaceState } from '@/core/types';

export interface PortabilityModalProps {
  readonly open: boolean;
  readonly workspace: WorkspaceState;
  readonly activeDatasheet: Datasheet;
  readonly locale: AppLocale;
  readonly copy: UiCopy;
  readonly onClose: () => void;
  readonly onImportCsv: (updatedDatasheet: Datasheet) => void;
  readonly onImportWorkspace: (nextWorkspace: WorkspaceState) => void;
}

function triggerDownload(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function PortabilityModal({
  open,
  workspace,
  activeDatasheet,
  locale,
  copy,
  onClose,
  onImportCsv,
  onImportWorkspace,
}: PortabilityModalProps) {
  const [payloadText, setPayloadText] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  if (!open) return null;

  const handleExportCsv = () => {
    const csv = exportDatasheetToCsv(activeDatasheet, workspace.datasheets);
    triggerDownload(`${activeDatasheet.id}.csv`, csv, 'text/csv;charset=utf-8');
    setIsError(false);
    setStatusMessage(
      locale === 'zh'
        ? `已导出 ${activeDatasheet.records.length} 条记录到 CSV。`
        : `Exported ${activeDatasheet.records.length} records to CSV.`,
    );
  };

  const handleExportJson = () => {
    const json = exportWorkspaceToJson(workspace);
    triggerDownload('apitable-workspace.json', json, 'application/json;charset=utf-8');
    setIsError(false);
    setStatusMessage(
      locale === 'zh'
        ? `已导出包含 ${workspace.datasheets.length} 张数据表的 JSON 备份。`
        : `Exported workspace JSON backup (${workspace.datasheets.length} datasheets).`,
    );
  };

  const handleImportCsv = () => {
    const res = importCsvIntoDatasheet(activeDatasheet, payloadText);
    if (res.importedCount === 0) {
      setIsError(true);
      setStatusMessage(
        locale === 'zh'
          ? '未检测到可导入的 CSV 记录行（首行需包含列名）。'
          : 'No importable CSV rows found (first row must match column names).',
      );
      return;
    }
    onImportCsv(res.datasheet);
    setIsError(false);
    setStatusMessage(
      locale === 'zh'
        ? `成功导入 ${res.importedCount} 条 CSV 记录到当前数据表。`
        : `Imported ${res.importedCount} CSV records into ${activeDatasheet.name}.`,
    );
  };

  const handleImportJson = () => {
    const next = importWorkspaceFromJson(payloadText);
    if (!next) {
      setIsError(true);
      setStatusMessage(
        locale === 'zh'
          ? '无效的 APITable 工作空间 JSON 格式。'
          : 'Invalid APITable workspace JSON format.',
      );
      return;
    }
    onImportWorkspace(next);
    setIsError(false);
    setStatusMessage(
      locale === 'zh'
        ? `已恢复 ${next.datasheets.length} 张数据表。`
        : `Restored ${next.datasheets.length} datasheets from JSON.`,
    );
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPayloadText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 20, 28, 0.45)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-lg rounded-xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: 'var(--api-surface)',
          borderColor: 'var(--api-border-strong)',
        }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ borderColor: 'var(--api-border)' }}
        >
          <div className="flex items-center gap-2 text-sm font-bold">
            <ArrowDownUp size={15} style={{ color: 'var(--api-accent)' }} />
            <span>{copy.portabilityTitle}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeLabel}
            className="p-1 rounded cursor-pointer"
            style={{ color: 'var(--api-muted)' }}
          >
            <X size={14} />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {/* Export buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2.5 rounded-lg border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
                color: 'var(--api-text)',
              }}
            >
              <Download size={13} style={{ color: 'var(--api-accent)' }} />
              <span>{copy.exportCsvBtn}</span>
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-2.5 rounded-lg border font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
                color: 'var(--api-text)',
              }}
            >
              <Download size={13} style={{ color: 'var(--api-accent)' }} />
              <span>{copy.exportJsonBtn}</span>
            </button>
          </div>

          {/* Import section */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span style={{ color: 'var(--api-text-secondary)' }}>
                {copy.pasteOrUploadHint}
              </span>
              <label
                className="px-2.5 py-1 rounded-md border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                style={{
                  backgroundColor: 'var(--api-accent-soft)',
                  borderColor: 'var(--api-accent)',
                  color: 'var(--api-accent)',
                }}
              >
                <Upload size={11} />
                <span>{locale === 'zh' ? '选择文件' : 'Choose File'}</span>
                <input
                  type="file"
                  accept=".csv,.json,text/csv,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={6}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              placeholder="Milestone,Stage,Priority,Owner,Done,Total..."
              className="w-full p-3 rounded-lg border font-mono text-[11px] outline-none resize-y"
              style={{
                backgroundColor: 'var(--api-bg)',
                borderColor: 'var(--api-border-strong)',
                color: 'var(--api-text)',
              }}
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleImportCsv}
                className="px-3 py-2 rounded-lg text-white font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--api-accent)' }}
              >
                {copy.importCsvBtn}
              </button>
              <button
                type="button"
                onClick={handleImportJson}
                className="px-3 py-2 rounded-lg border font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--api-surface-subtle)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              >
                {copy.importJsonBtn}
              </button>
            </div>
          </div>

          {statusMessage && (
            <div
              className="p-2.5 rounded-lg border flex items-center gap-2 text-xs"
              style={{
                backgroundColor: isError ? 'var(--api-rose-soft)' : 'var(--api-emerald-soft)',
                borderColor: isError ? 'var(--api-rose)' : 'var(--api-emerald)',
                color: isError ? 'var(--api-rose)' : 'var(--api-emerald)',
              }}
            >
              <CheckCircle2 size={14} className="shrink-0" />
              <span>{statusMessage}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
