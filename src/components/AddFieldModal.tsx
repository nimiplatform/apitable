import { useState } from 'react';
import { Columns3, X } from 'lucide-react';
import { FIELD_TYPE_LABELS, type UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet, FieldType } from '@/core/types';

export interface AddFieldModalProps {
  readonly open: boolean;
  readonly datasheets: readonly Datasheet[];
  readonly activeDatasheetId: string;
  readonly locale: AppLocale;
  readonly copy: UiCopy;
  readonly onClose: () => void;
  readonly onCreateField: (spec: {
    readonly name: string;
    readonly nameZh?: string;
    readonly type: FieldType;
    readonly options?: readonly string[];
    readonly currencySymbol?: string;
    readonly formulaExpression?: string;
    readonly targetDatasheetId?: string;
  }) => void;
}

const ALL_FIELD_TYPES: readonly FieldType[] = [
  'Text',
  'Number',
  'Currency',
  'SingleSelect',
  'MultiSelect',
  'Rating',
  'Checkbox',
  'Date',
  'Link',
  'Formula',
];

export function AddFieldModal({
  open,
  datasheets,
  activeDatasheetId,
  locale,
  copy,
  onClose,
  onCreateField,
}: AddFieldModalProps) {
  const [nameEn, setNameEn] = useState('');
  const [nameZh, setNameZh] = useState('');
  const [type, setType] = useState<FieldType>('Text');
  const [optionsText, setOptionsText] = useState('High, Medium, Low');
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [formulaExpr, setFormulaExpr] = useState('ROUND({Done} / {Total} * 100, 1)');
  const [targetSheetId, setTargetSheetId] = useState(
    datasheets.find((d) => d.id !== activeDatasheetId)?.id ?? datasheets[0]?.id ?? '',
  );

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameEn.trim() || nameZh.trim();
    if (!cleaned) return;
    onCreateField({
      name: nameEn.trim() || cleaned,
      nameZh: nameZh.trim() || undefined,
      type,
      options:
        type === 'SingleSelect' || type === 'MultiSelect'
          ? optionsText
              .split(/[,，]/)
              .map((s) => s.trim())
              .filter(Boolean)
          : undefined,
      currencySymbol: type === 'Currency' ? currencySymbol : undefined,
      formulaExpression: type === 'Formula' ? formulaExpr : undefined,
      targetDatasheetId: type === 'Link' ? targetSheetId : undefined,
    });
    setNameEn('');
    setNameZh('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(18, 20, 28, 0.45)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-xl border shadow-2xl overflow-hidden"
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
            <Columns3 size={15} style={{ color: 'var(--api-accent)' }} />
            <span>{copy.addFieldTitle}</span>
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

        <div className="p-5 space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                {copy.fieldNameEn}
              </span>
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="e.g. Effort"
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--api-bg)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              />
            </label>
            <label className="space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                {copy.fieldNameZh}
              </span>
              <input
                type="text"
                value={nameZh}
                onChange={(e) => setNameZh(e.target.value)}
                placeholder="例如：工作量"
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--api-bg)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              />
            </label>
          </div>

          <label className="space-y-1 block">
            <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
              {copy.fieldTypeLabel}
            </span>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as FieldType)}
              className="w-full px-2.5 py-1.5 rounded-lg border outline-none cursor-pointer"
              style={{
                backgroundColor: 'var(--api-bg)',
                borderColor: 'var(--api-border-strong)',
                color: 'var(--api-text)',
              }}
            >
              {ALL_FIELD_TYPES.map((ft) => (
                <option key={ft} value={ft}>
                  {locale === 'zh'
                    ? `${FIELD_TYPE_LABELS[ft].zh} (${FIELD_TYPE_LABELS[ft].en})`
                    : FIELD_TYPE_LABELS[ft].en}
                </option>
              ))}
            </select>
          </label>

          {(type === 'SingleSelect' || type === 'MultiSelect') && (
            <label className="space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                {copy.selectOptionsLabel}
              </span>
              <input
                type="text"
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--api-bg)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              />
            </label>
          )}

          {type === 'Currency' && (
            <label className="space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                {locale === 'zh' ? '货币符号' : 'Currency Symbol'}
              </span>
              <select
                value={currencySymbol}
                onChange={(e) => setCurrencySymbol(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--api-bg)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              >
                <option value="$">$ USD</option>
                <option value="¥">¥ CNY / JPY</option>
                <option value="€">€ EUR</option>
              </select>
            </label>
          )}

          {type === 'Formula' && (
            <label className="space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                {copy.formulaExprLabel}
              </span>
              <input
                type="text"
                value={formulaExpr}
                onChange={(e) => setFormulaExpr(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border font-mono outline-none"
                style={{
                  backgroundColor: 'var(--api-bg)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              />
            </label>
          )}

          {type === 'Link' && (
            <label className="space-y-1 block">
              <span className="font-semibold" style={{ color: 'var(--api-text-secondary)' }}>
                {copy.targetDatasheetLabel}
              </span>
              <select
                value={targetSheetId}
                onChange={(e) => setTargetSheetId(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border outline-none"
                style={{
                  backgroundColor: 'var(--api-bg)',
                  borderColor: 'var(--api-border-strong)',
                  color: 'var(--api-text)',
                }}
              >
                {datasheets.map((ds) => (
                  <option key={ds.id} value={ds.id}>
                    {locale === 'zh' ? ds.nameZh || ds.name : ds.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <div
          className="px-5 py-3 border-t flex items-center justify-end gap-2"
          style={{ borderColor: 'var(--api-border)' }}
        >
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
          >
            {copy.closeLabel}
          </button>
          <button
            type="submit"
            className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white cursor-pointer"
            style={{ backgroundColor: 'var(--api-accent)' }}
          >
            {copy.saveLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
