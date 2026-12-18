import { useState } from 'react';
import { Calculator, Check, Link2, Star } from 'lucide-react';
import {
  evaluateFormula,
  findSelectOption,
  getRecordTitle,
  resolveLinkedRecordTitles,
} from '@/core/datasheet';
import { getOptionLabel, type UiCopy } from '@/core/i18n';
import type {
  AppLocale,
  Datasheet,
  DatasheetRecord,
  FieldDefinition,
} from '@/core/types';
import { getPillTheme } from './pillColors';

export interface CellRendererProps {
  readonly datasheet: Datasheet;
  readonly allDatasheets: readonly Datasheet[];
  readonly record: DatasheetRecord;
  readonly field: FieldDefinition;
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onUpdateCell: (recordId: string, fieldId: string, value: unknown) => void;
  readonly onJumpToLinkedRecord?: (targetDatasheetId: string, recordId: string) => void;
}

export function CellRenderer({
  datasheet,
  allDatasheets,
  record,
  field,
  locale,
  isDark,
  copy,
  onUpdateCell,
  onJumpToLinkedRecord,
}: CellRendererProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [popoverOpen, setPopoverOpen] = useState(false);

  const raw = record.cells[field.id];

  // 1. Formula (read-only computed cell)
  if (field.type === 'Formula') {
    const res = evaluateFormula(
      field.formulaExpression ?? '',
      { fields: datasheet.fields, record, allRecords: datasheet.records },
      field,
    );
    return (
      <div
        className="w-full px-2.5 py-1.5 flex items-center justify-between gap-1.5 text-xs tabular-nums"
        title={`=${field.formulaExpression ?? ''}`}
      >
        <span
          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded font-mono font-semibold"
          style={{
            backgroundColor: res.ok ? 'var(--api-accent-soft)' : 'var(--api-rose-soft)',
            color: res.ok ? 'var(--api-accent)' : 'var(--api-rose)',
          }}
        >
          <Calculator size={10} />
          <span>{res.formatted}</span>
        </span>
      </div>
    );
  }

  // 2. Checkbox
  if (field.type === 'Checkbox') {
    const checked = Boolean(raw);
    return (
      <div className="w-full px-2.5 py-1.5 flex items-center justify-center">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={field.name}
          onClick={() => onUpdateCell(record.id, field.id, !checked)}
          className="w-4 h-4 rounded border flex items-center justify-center cursor-pointer transition-colors"
          style={{
            backgroundColor: checked ? 'var(--api-accent)' : 'transparent',
            borderColor: checked ? 'var(--api-accent)' : 'var(--api-border-strong)',
            color: '#ffffff',
          }}
        >
          {checked && <Check size={11} strokeWidth={3} />}
        </button>
      </div>
    );
  }

  // 3. Rating (1-5 stars)
  if (field.type === 'Rating') {
    const score = typeof raw === 'number' ? Math.max(0, Math.min(5, Math.round(raw))) : 0;
    return (
      <div className="w-full px-2 py-1.5 flex items-center gap-0.5" aria-label={`${score}/5`}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => onUpdateCell(record.id, field.id, n === score ? 0 : n)}
            className="p-0.5 cursor-pointer"
            aria-label={`Rate ${n}`}
          >
            <Star
              size={13}
              fill={n <= score ? '#f59e0b' : 'none'}
              color={n <= score ? '#f59e0b' : 'var(--api-border-strong)'}
            />
          </button>
        ))}
      </div>
    );
  }

  // 4. SingleSelect
  if (field.type === 'SingleSelect') {
    const opt = typeof raw === 'string' ? findSelectOption(field, raw) : undefined;
    const pill = opt ? getPillTheme(opt.color, isDark) : null;
    return (
      <div className="w-full px-2 py-1">
        <select
          aria-label={field.name}
          value={opt?.id ?? ''}
          onChange={(e) => onUpdateCell(record.id, field.id, e.target.value || null)}
          className="w-full px-2 py-0.5 rounded-full text-[11px] font-semibold outline-none cursor-pointer border"
          style={
            pill
              ? {
                  backgroundColor: pill.bg,
                  color: pill.fg,
                  borderColor: pill.border,
                }
              : {
                  backgroundColor: 'transparent',
                  color: 'var(--api-muted)',
                  borderColor: 'transparent',
                }
          }
        >
          <option value="">—</option>
          {(field.options ?? []).map((o) => (
            <option key={o.id} value={o.id}>
              {getOptionLabel(o, locale)}
            </option>
          ))}
        </select>
      </div>
    );
  }

  // 5. MultiSelect
  if (field.type === 'MultiSelect') {
    const selectedIds = Array.isArray(raw) ? raw.map(String) : [];
    const options = field.options ?? [];

    const toggleOption = (optId: string) => {
      const next = selectedIds.includes(optId)
        ? selectedIds.filter((id) => id !== optId)
        : [...selectedIds, optId];
      onUpdateCell(record.id, field.id, next);
    };

    return (
      <div className="relative w-full px-2 py-1">
        <button
          type="button"
          onClick={() => setPopoverOpen((v) => !v)}
          className="w-full min-h-[24px] flex items-center gap-1 flex-wrap text-left cursor-pointer"
        >
          {selectedIds.length === 0 ? (
            <span className="text-[11px]" style={{ color: 'var(--api-muted)' }}>
              +
            </span>
          ) : (
            selectedIds.map((id) => {
              const opt = findSelectOption(field, id);
              const pill = getPillTheme(opt?.color ?? 'slate', isDark);
              return (
                <span
                  key={id}
                  className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold leading-tight"
                  style={{ backgroundColor: pill.bg, color: pill.fg }}
                >
                  {opt ? getOptionLabel(opt, locale) : id}
                </span>
              );
            })
          )}
        </button>

        {popoverOpen && (
          <div
            className="absolute left-1 top-full mt-1 z-30 w-44 p-1.5 rounded-lg border space-y-1"
            style={{
              backgroundColor: 'var(--api-surface)',
              borderColor: 'var(--api-border-strong)',
              boxShadow: 'var(--api-shadow-popover)',
            }}
          >
            {options.map((opt) => {
              const active = selectedIds.includes(opt.id);
              const pill = getPillTheme(opt.color, isDark);
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => toggleOption(opt.id)}
                  className="w-full px-2 py-1 rounded flex items-center justify-between text-xs cursor-pointer"
                  style={{
                    backgroundColor: active ? pill.bg : 'transparent',
                    color: active ? pill.fg : 'var(--api-text)',
                  }}
                >
                  <span className="truncate">{getOptionLabel(opt, locale)}</span>
                  {active && <Check size={12} />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="w-full pt-1 mt-1 border-t text-[11px] text-center cursor-pointer"
              style={{ borderColor: 'var(--api-border)', color: 'var(--api-muted)' }}
            >
              {copy.closeLabel}
            </button>
          </div>
        )}
      </div>
    );
  }

  // 6. Link (relational cross-table record reference)
  if (field.type === 'Link') {
    const linked = resolveLinkedRecordTitles(field, raw, allDatasheets);
    const targetSheet = allDatasheets.find((ds) => ds.id === field.targetDatasheetId);
    const selectedIds = Array.isArray(raw) ? raw.map(String) : [];

    const toggleLink = (recId: string) => {
      const next = selectedIds.includes(recId)
        ? selectedIds.filter((id) => id !== recId)
        : [...selectedIds, recId];
      onUpdateCell(record.id, field.id, next);
    };

    return (
      <div className="relative w-full px-2 py-1">
        <div className="flex items-center gap-1 flex-wrap min-h-[24px]">
          {linked.length === 0 ? (
            <button
              type="button"
              onClick={() => setPopoverOpen((v) => !v)}
              className="text-[11px] cursor-pointer"
              style={{ color: 'var(--api-muted)' }}
            >
              {copy.linkPickerEmpty}
            </button>
          ) : (
            <>
              {linked.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (targetSheet && onJumpToLinkedRecord) {
                      onJumpToLinkedRecord(targetSheet.id, item.id);
                    } else {
                      setPopoverOpen((v) => !v);
                    }
                  }}
                  title={item.title}
                  className="inline-flex items-center gap-1 max-w-[150px] px-1.5 py-0.5 rounded text-[11px] font-medium cursor-pointer truncate"
                  style={{
                    backgroundColor: 'var(--api-accent-soft)',
                    color: 'var(--api-accent)',
                  }}
                >
                  <Link2 size={10} className="shrink-0" />
                  <span className="truncate">{item.title.split('·')[0]?.trim()}</span>
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPopoverOpen((v) => !v)}
                className="px-1 text-[11px] rounded cursor-pointer"
                style={{ color: 'var(--api-muted)' }}
                aria-label="Edit linked records"
              >
                +
              </button>
            </>
          )}
        </div>

        {popoverOpen && targetSheet && (
          <div
            className="absolute left-1 top-full mt-1 z-30 w-60 max-h-56 overflow-y-auto p-1.5 rounded-lg border space-y-1"
            style={{
              backgroundColor: 'var(--api-surface)',
              borderColor: 'var(--api-border-strong)',
              boxShadow: 'var(--api-shadow-popover)',
            }}
          >
            {targetSheet.records.map((targetRec) => {
              const active = selectedIds.includes(targetRec.id);
              const title = getRecordTitle(targetSheet, targetRec);
              return (
                <button
                  key={targetRec.id}
                  type="button"
                  onClick={() => toggleLink(targetRec.id)}
                  className="w-full px-2 py-1 rounded flex items-center justify-between gap-2 text-left text-xs cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--api-accent-soft)' : 'transparent',
                    color: active ? 'var(--api-accent)' : 'var(--api-text)',
                  }}
                >
                  <span className="truncate">{title}</span>
                  {active && <Check size={12} className="shrink-0" />}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setPopoverOpen(false)}
              className="w-full pt-1 mt-1 border-t text-[11px] text-center cursor-pointer"
              style={{ borderColor: 'var(--api-border)', color: 'var(--api-muted)' }}
            >
              {copy.closeLabel}
            </button>
          </div>
        )}
      </div>
    );
  }

  // 7. Date
  if (field.type === 'Date') {
    return (
      <div className="w-full px-2 py-1">
        <input
          type="date"
          aria-label={field.name}
          value={typeof raw === 'string' ? raw : ''}
          onChange={(e) => onUpdateCell(record.id, field.id, e.target.value || null)}
          className="w-full bg-transparent text-xs tabular-nums outline-none cursor-pointer"
          style={{ color: 'var(--api-text)' }}
        />
      </div>
    );
  }

  // 8-10. Text / Number / Currency (click-to-edit inline)
  const startEdit = () => {
    setDraft(raw === null || raw === undefined ? '' : String(raw));
    setEditing(true);
  };

  const commit = () => {
    setEditing(false);
    onUpdateCell(record.id, field.id, draft);
  };

  if (editing) {
    return (
      <div className="w-full px-1.5 py-0.5">
        <input
          autoFocus
          type={field.type === 'Number' || field.type === 'Currency' ? 'number' : 'text'}
          step={field.precision === 1 ? '0.1' : 'any'}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commit();
            if (e.key === 'Escape') setEditing(false);
          }}
          className="w-full px-1.5 py-1 rounded border text-xs outline-none"
          style={{
            backgroundColor: 'var(--api-surface)',
            borderColor: 'var(--api-accent)',
            color: 'var(--api-text)',
          }}
        />
      </div>
    );
  }

  let displayValue = '';
  if (field.type === 'Currency' && typeof raw === 'number') {
    displayValue = `${field.currencySymbol ?? '$'}${raw.toLocaleString('en-US')}`;
  } else if (raw !== null && raw !== undefined) {
    displayValue = String(raw);
  }

  const isNumeric = field.type === 'Number' || field.type === 'Currency';

  return (
    <button
      type="button"
      onClick={startEdit}
      className={`w-full min-h-[30px] px-2.5 py-1.5 text-xs truncate cursor-text block ${
        isNumeric ? 'text-right tabular-nums font-medium' : 'text-left'
      }`}
      style={{ color: displayValue ? 'var(--api-text)' : 'var(--api-muted)' }}
      title={displayValue}
    >
      {displayValue || '—'}
    </button>
  );
}
