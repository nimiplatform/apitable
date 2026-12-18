import { Copy, Trash2, X } from 'lucide-react';
import { getRecordTitle } from '@/core/datasheet';
import { FIELD_TYPE_LABELS, getFieldLabel, type UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet, DatasheetRecord } from '@/core/types';
import { CellRenderer } from './CellRenderer';

export interface RecordDetailModalProps {
  readonly datasheet: Datasheet;
  readonly allDatasheets: readonly Datasheet[];
  readonly record: DatasheetRecord | null;
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onClose: () => void;
  readonly onUpdateCell: (recordId: string, fieldId: string, value: unknown) => void;
  readonly onDuplicateRecord: (recordId: string) => void;
  readonly onDeleteRecord: (recordId: string) => void;
  readonly onJumpToLinkedRecord: (targetDatasheetId: string, recordId: string) => void;
}

export function RecordDetailModal({
  datasheet,
  allDatasheets,
  record,
  locale,
  isDark,
  copy,
  onClose,
  onUpdateCell,
  onDuplicateRecord,
  onDeleteRecord,
  onJumpToLinkedRecord,
}: RecordDetailModalProps) {
  if (!record) return null;

  const title = getRecordTitle(datasheet, record);

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      style={{ backgroundColor: 'rgba(18, 20, 28, 0.42)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        aria-label={copy.recordDetailTitle}
        className="w-full max-w-md h-full flex flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--api-surface)',
          borderColor: 'var(--api-border-strong)',
        }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: 'var(--api-border)' }}
        >
          <div className="min-w-0">
            <div className="text-[11px] font-medium" style={{ color: 'var(--api-muted)' }}>
              {copy.recordDetailTitle} · {record.id}
            </div>
            <h2 className="text-sm font-bold m-0 truncate">{title}</h2>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => onDuplicateRecord(record.id)}
              title={copy.duplicateRecord}
              aria-label={copy.duplicateRecord}
              className="p-1.5 rounded-md border cursor-pointer"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
                color: 'var(--api-text-secondary)',
              }}
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              onClick={() => {
                onDeleteRecord(record.id);
                onClose();
              }}
              title={copy.deleteRecord}
              aria-label={copy.deleteRecord}
              className="p-1.5 rounded-md border cursor-pointer"
              style={{
                backgroundColor: 'var(--api-rose-soft)',
                borderColor: 'var(--api-rose)',
                color: 'var(--api-rose)',
              }}
            >
              <Trash2 size={13} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.closeLabel}
              className="p-1.5 rounded-md border cursor-pointer"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
                color: 'var(--api-text-secondary)',
              }}
            >
              <X size={13} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3.5">
          {datasheet.fields.map((field) => (
            <div key={field.id} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                  {getFieldLabel(field, locale)}
                </span>
                <span className="text-[10px] font-mono" style={{ color: 'var(--api-muted)' }}>
                  {locale === 'zh'
                    ? FIELD_TYPE_LABELS[field.type].zh
                    : FIELD_TYPE_LABELS[field.type].en}
                </span>
              </div>
              <div
                className="rounded-lg border min-h-[34px] flex items-center"
                style={{
                  backgroundColor: 'var(--api-surface-subtle)',
                  borderColor: 'var(--api-border)',
                }}
              >
                <CellRenderer
                  datasheet={datasheet}
                  allDatasheets={allDatasheets}
                  record={record}
                  field={field}
                  locale={locale}
                  isDark={isDark}
                  copy={copy}
                  onUpdateCell={onUpdateCell}
                  onJumpToLinkedRecord={onJumpToLinkedRecord}
                />
              </div>
              {field.type === 'Formula' && field.formulaExpression && (
                <div className="text-[10px] font-mono" style={{ color: 'var(--api-muted)' }}>
                  = {field.formulaExpression}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
