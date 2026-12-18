import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calculator,
  Calendar,
  Plus,
  Star,
} from 'lucide-react';
import {
  buildKanbanColumns,
  evaluateRecordFormulas,
  findSelectOption,
  getRecordTitle,
} from '@/core/datasheet';
import { getFieldLabel, getOptionLabel, type UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet, DatasheetRecord } from '@/core/types';
import { getPillTheme } from './pillColors';

export interface KanbanViewProps {
  readonly datasheet: Datasheet;
  readonly records: readonly DatasheetRecord[];
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onTransitionStage: (
    recordId: string,
    stageFieldId: string,
    target: { readonly optionId?: string; readonly step?: -1 | 1 },
  ) => void;
  readonly onAddRecordInStage: (stageFieldId: string, optionId: string) => void;
  readonly onInspectRecord: (recordId: string) => void;
}

export function KanbanView({
  datasheet,
  records,
  locale,
  isDark,
  copy,
  onTransitionStage,
  onAddRecordInStage,
  onInspectRecord,
}: KanbanViewProps) {
  const selectFields = datasheet.fields.filter(
    (f) => f.type === 'SingleSelect' && (f.options?.length ?? 0) > 0,
  );
  const [selectedGroupFieldId, setSelectedGroupFieldId] = useState<string | undefined>(undefined);
  const [dragRecordId, setDragRecordId] = useState<string | null>(null);

  const effectiveFieldId =
    selectedGroupFieldId && selectFields.some((f) => f.id === selectedGroupFieldId)
      ? selectedGroupFieldId
      : datasheet.kanbanFieldId;

  const { field: stageField, columns } = buildKanbanColumns(datasheet, records, effectiveFieldId);

  if (!stageField) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-xs" style={{ color: 'var(--api-muted)' }}>
        {locale === 'zh'
          ? '请先添加一个「单选」字段以启用看板视图。'
          : 'Add a Single Select field to group records in Kanban View.'}
      </div>
    );
  }

  const secondarySelect = datasheet.fields.find(
    (f) => f.type === 'SingleSelect' && f.id !== stageField.id,
  );
  const ratingField = datasheet.fields.find((f) => f.type === 'Rating');
  const formulaField = datasheet.fields.find((f) => f.type === 'Formula');
  const dateField = datasheet.fields.find((f) => f.type === 'Date');
  const ownerField = datasheet.fields.find(
    (f) => f.type === 'Text' && f.id !== datasheet.fields[0]?.id,
  );

  const stageOptions = stageField.options ?? [];

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Kanban group selector bar */}
      {selectFields.length > 1 && (
        <div
          className="px-4 py-2 border-b flex items-center gap-2 text-xs shrink-0"
          style={{ borderColor: 'var(--api-border)', backgroundColor: 'var(--api-surface)' }}
        >
          <span style={{ color: 'var(--api-muted)' }}>
            {locale === 'zh' ? '看板分组字段:' : 'Group stages by:'}
          </span>
          <select
            value={stageField.id}
            onChange={(e) => setSelectedGroupFieldId(e.target.value)}
            className="px-2 py-1 rounded border text-xs outline-none cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text)',
            }}
          >
            {selectFields.map((f) => (
              <option key={f.id} value={f.id}>
                {getFieldLabel(f, locale)}
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Columns */}
      <div className="flex-1 overflow-x-auto overflow-y-hidden p-4 flex items-start gap-3.5">
        {columns.map((col, colIdx) => {
          const pill = getPillTheme(col.option.color, isDark);
          const isRealOption = col.option.id !== '__uncategorized__';
          const canMoveLeft = isRealOption && colIdx > 0;
          const canMoveRight = isRealOption && colIdx < stageOptions.length - 1;

          return (
            <section
              key={col.option.id}
              data-kanban-stage={col.option.id}
              onDragOver={(e) => {
                if (isRealOption) e.preventDefault();
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragRecordId && isRealOption) {
                  onTransitionStage(dragRecordId, stageField.id, { optionId: col.option.id });
                }
                setDragRecordId(null);
              }}
              className="w-76 shrink-0 max-h-full flex flex-col rounded-xl border"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
              }}
            >
              {/* Stage Header */}
              <div
                className="px-3 py-2.5 border-b flex items-center justify-between gap-2 shrink-0"
                style={{ borderColor: 'var(--api-border)' }}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: pill.bar }}
                  />
                  <span
                    className="px-2 py-0.5 rounded-full text-xs font-semibold truncate"
                    style={{ backgroundColor: pill.bg, color: pill.fg }}
                  >
                    {getOptionLabel(col.option, locale)}
                  </span>
                </div>
                <span
                  className="text-[11px] font-semibold px-2 py-0.5 rounded-full tabular-nums"
                  style={{
                    backgroundColor: 'var(--api-surface)',
                    color: 'var(--api-muted)',
                  }}
                >
                  {col.records.length}
                </span>
              </div>

              {/* Cards */}
              <div className="flex-1 overflow-y-auto p-2.5 space-y-2.5">
                {col.records.map((rec) => {
                  const title = getRecordTitle(datasheet, rec);
                  const formulas = evaluateRecordFormulas(datasheet, rec);
                  const formulaResult = formulaField ? formulas[formulaField.id] : undefined;
                  const secOpt =
                    secondarySelect && typeof rec.cells[secondarySelect.id] === 'string'
                      ? findSelectOption(secondarySelect, rec.cells[secondarySelect.id] as string)
                      : undefined;
                  const secPill = secOpt ? getPillTheme(secOpt.color, isDark) : null;
                  const rating =
                    ratingField && typeof rec.cells[ratingField.id] === 'number'
                      ? (rec.cells[ratingField.id] as number)
                      : 0;
                  const dateStr =
                    dateField && typeof rec.cells[dateField.id] === 'string'
                      ? (rec.cells[dateField.id] as string)
                      : '';
                  const ownerStr =
                    ownerField && typeof rec.cells[ownerField.id] === 'string'
                      ? (rec.cells[ownerField.id] as string)
                      : '';

                  return (
                    <article
                      key={rec.id}
                      draggable
                      onDragStart={() => setDragRecordId(rec.id)}
                      onDragEnd={() => setDragRecordId(null)}
                      data-kanban-card={rec.id}
                      className="rounded-lg border p-3 space-y-2 transition-shadow hover:shadow-md"
                      style={{
                        backgroundColor: 'var(--api-surface)',
                        borderColor: 'var(--api-border)',
                        boxShadow: 'var(--api-shadow-card)',
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => onInspectRecord(rec.id)}
                        className="w-full text-left text-xs font-semibold leading-snug cursor-pointer"
                        style={{ color: 'var(--api-text)' }}
                      >
                        {title}
                      </button>

                      {/* Metadata chips */}
                      <div className="flex items-center gap-1.5 flex-wrap text-[11px]">
                        {secOpt && secPill && (
                          <span
                            className="px-1.5 py-0.5 rounded-full font-semibold text-[10px]"
                            style={{ backgroundColor: secPill.bg, color: secPill.fg }}
                          >
                            {getOptionLabel(secOpt, locale)}
                          </span>
                        )}
                        {formulaResult && (
                          <span
                            className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded font-mono text-[10px] font-semibold"
                            style={{
                              backgroundColor: 'var(--api-accent-soft)',
                              color: 'var(--api-accent)',
                            }}
                          >
                            <Calculator size={10} />
                            <span>{formulaResult.formatted}</span>
                          </span>
                        )}
                        {rating > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-amber-500 font-semibold text-[10px]">
                            <Star size={10} fill="currentColor" />
                            <span>{rating}</span>
                          </span>
                        )}
                      </div>

                      {(ownerStr || dateStr) && (
                        <div
                          className="flex items-center justify-between gap-2 text-[11px]"
                          style={{ color: 'var(--api-muted)' }}
                        >
                          <span className="truncate">{ownerStr}</span>
                          {dateStr && (
                            <span className="inline-flex items-center gap-1 tabular-nums shrink-0">
                              <Calendar size={10} />
                              <span>{dateStr}</span>
                            </span>
                          )}
                        </div>
                      )}

                      {/* 1-Click Stage Transition Controls */}
                      {isRealOption && (
                        <div
                          className="pt-2 border-t flex items-center justify-between gap-1"
                          style={{ borderColor: 'var(--api-border)' }}
                        >
                          <button
                            type="button"
                            disabled={!canMoveLeft}
                            onClick={() =>
                              onTransitionStage(rec.id, stageField.id, { step: -1 })
                            }
                            aria-label={`${copy.movePrevStage}: ${title}`}
                            title={copy.movePrevStage}
                            className="px-2 py-1 rounded border text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                            style={{
                              backgroundColor: 'var(--api-surface-subtle)',
                              borderColor: 'var(--api-border)',
                              color: 'var(--api-text-secondary)',
                            }}
                          >
                            <ArrowLeft size={11} />
                          </button>

                          <select
                            aria-label={`Stage for ${title}`}
                            value={col.option.id}
                            onChange={(e) =>
                              onTransitionStage(rec.id, stageField.id, {
                                optionId: e.target.value,
                              })
                            }
                            className="flex-1 min-w-0 px-1.5 py-0.5 rounded border text-[10px] outline-none cursor-pointer"
                            style={{
                              backgroundColor: 'var(--api-surface-subtle)',
                              borderColor: 'var(--api-border)',
                              color: 'var(--api-text-secondary)',
                            }}
                          >
                            {stageOptions.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {getOptionLabel(opt, locale)}
                              </option>
                            ))}
                          </select>

                          <button
                            type="button"
                            disabled={!canMoveRight}
                            onClick={() =>
                              onTransitionStage(rec.id, stageField.id, { step: 1 })
                            }
                            aria-label={`${copy.moveNextStage}: ${title}`}
                            title={copy.moveNextStage}
                            className="px-2 py-1 rounded border text-[10px] font-medium inline-flex items-center gap-1 cursor-pointer disabled:opacity-35"
                            style={{
                              backgroundColor: 'var(--api-accent-soft)',
                              borderColor: 'var(--api-accent)',
                              color: 'var(--api-accent)',
                            }}
                          >
                            <ArrowRight size={11} />
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>

              {/* + Add Card */}
              {isRealOption && (
                <div className="p-2 border-t shrink-0" style={{ borderColor: 'var(--api-border)' }}>
                  <button
                    type="button"
                    onClick={() => onAddRecordInStage(stageField.id, col.option.id)}
                    className="w-full py-1.5 rounded-md text-xs font-medium inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                    style={{ color: 'var(--api-accent)' }}
                  >
                    <Plus size={13} />
                    <span>{copy.addCardInStage}</span>
                  </button>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
