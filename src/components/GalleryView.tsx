import { Calculator, Calendar, Check, Link2, Star } from 'lucide-react';
import {
  evaluateRecordFormulas,
  findSelectOption,
  formatCellForDisplay,
  getKanbanField,
  getRecordTitle,
  resolveLinkedRecordTitles,
} from '@/core/datasheet';
import { getFieldLabel, getOptionLabel, type UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet, DatasheetRecord, SelectColor } from '@/core/types';
import { getPillTheme } from './pillColors';

export interface GalleryViewProps {
  readonly datasheet: Datasheet;
  readonly allDatasheets: readonly Datasheet[];
  readonly records: readonly DatasheetRecord[];
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onUpdateCell: (recordId: string, fieldId: string, value: unknown) => void;
  readonly onInspectRecord: (recordId: string) => void;
}

const COVER_PALETTE: readonly SelectColor[] = ['violet', 'indigo', 'teal', 'blue', 'emerald', 'amber'];

export function GalleryView({
  datasheet,
  allDatasheets,
  records,
  locale,
  isDark,
  copy,
  onUpdateCell,
  onInspectRecord,
}: GalleryViewProps) {
  if (records.length === 0) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-xs" style={{ color: 'var(--api-muted)' }}>
        {copy.emptyRecordsHint}
      </div>
    );
  }

  const stageField = getKanbanField(datasheet);
  const ratingField = datasheet.fields.find((f) => f.type === 'Rating');
  const checkboxField = datasheet.fields.find((f) => f.type === 'Checkbox');
  const formulaField = datasheet.fields.find((f) => f.type === 'Formula');
  const multiField = datasheet.fields.find((f) => f.type === 'MultiSelect');
  const linkField = datasheet.fields.find((f) => f.type === 'Link');
  const currencyField = datasheet.fields.find((f) => f.type === 'Currency');
  const dateFields = datasheet.fields.filter((f) => f.type === 'Date');

  return (
    <div className="h-full overflow-y-auto p-5">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {records.map((rec, idx) => {
          const title = getRecordTitle(datasheet, rec);
          const stageOpt =
            stageField && typeof rec.cells[stageField.id] === 'string'
              ? findSelectOption(stageField, rec.cells[stageField.id] as string)
              : undefined;
          const coverColor: SelectColor =
            stageOpt?.color ?? COVER_PALETTE[idx % COVER_PALETTE.length]!;
          const coverTheme = getPillTheme(coverColor, isDark);
          const formulas = evaluateRecordFormulas(datasheet, rec);
          const formulaVal = formulaField ? formulas[formulaField.id] : undefined;
          const rating =
            ratingField && typeof rec.cells[ratingField.id] === 'number'
              ? (rec.cells[ratingField.id] as number)
              : 0;
          const checked = checkboxField ? Boolean(rec.cells[checkboxField.id]) : false;
          const multiIds =
            multiField && Array.isArray(rec.cells[multiField.id])
              ? (rec.cells[multiField.id] as readonly string[])
              : [];
          const links = linkField
            ? resolveLinkedRecordTitles(linkField, rec.cells[linkField.id], allDatasheets)
            : [];
          const currencyDisplay = currencyField
            ? formatCellForDisplay(datasheet, currencyField, rec, allDatasheets, locale)
            : '';
          const startDate =
            dateFields[0] && typeof rec.cells[dateFields[0].id] === 'string'
              ? (rec.cells[dateFields[0].id] as string)
              : '';
          const endDate =
            dateFields[1] && typeof rec.cells[dateFields[1].id] === 'string'
              ? (rec.cells[dateFields[1].id] as string)
              : '';

          return (
            <article
              key={rec.id}
              data-gallery-card={rec.id}
              className="rounded-xl border overflow-hidden flex flex-col transition-transform hover:-translate-y-0.5"
              style={{
                backgroundColor: 'var(--api-surface)',
                borderColor: 'var(--api-border)',
                boxShadow: 'var(--api-shadow-card)',
              }}
            >
              {/* Visual Cover Banner */}
              <div
                onClick={() => onInspectRecord(rec.id)}
                className="relative h-24 p-3.5 flex flex-col justify-between cursor-pointer overflow-hidden"
                style={{ background: coverTheme.gradient }}
              >
                {/* Decorative APITable grid watermark */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 120 80"
                  className="absolute right-0 bottom-0 w-28 h-20 opacity-15 pointer-events-none"
                >
                  <rect x="12" y="10" width="28" height="24" rx="4" fill="#fff" />
                  <rect x="46" y="10" width="28" height="24" rx="4" fill="#fff" />
                  <rect x="80" y="10" width="28" height="24" rx="4" fill="#fff" />
                  <rect x="12" y="42" width="62" height="24" rx="4" fill="#fff" />
                  <circle cx="94" cy="54" r="12" fill="#fff" />
                </svg>

                <div className="relative z-10 flex items-center justify-between gap-2">
                  {stageOpt ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-white/20 text-white backdrop-blur-xs">
                      {getOptionLabel(stageOpt, locale)}
                    </span>
                  ) : (
                    <span className="text-xs text-white/80">{datasheet.icon}</span>
                  )}

                  {formulaVal && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-black/25 text-white">
                      <Calculator size={10} />
                      <span>{formulaVal.formatted}</span>
                    </span>
                  )}
                </div>

                <div className="relative z-10 flex items-center justify-between text-[11px] text-white/90">
                  <span className="font-semibold tabular-nums">{currencyDisplay}</span>
                  {(startDate || endDate) && (
                    <span className="inline-flex items-center gap-1 tabular-nums text-[10px]">
                      <Calendar size={10} />
                      <span>{startDate || endDate}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Card Body */}
              <div className="p-3.5 flex-1 flex flex-col justify-between gap-3">
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => onInspectRecord(rec.id)}
                    className="w-full text-left text-xs font-bold leading-snug cursor-pointer"
                    style={{ color: 'var(--api-text)' }}
                  >
                    {title}
                  </button>

                  {multiField && multiIds.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      {multiIds.map((id) => {
                        const opt = findSelectOption(multiField, id);
                        const pill = getPillTheme(opt?.color ?? 'slate', isDark);
                        return (
                          <span
                            key={id}
                            className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold"
                            style={{ backgroundColor: pill.bg, color: pill.fg }}
                          >
                            {opt ? getOptionLabel(opt, locale) : id}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {links.length > 0 && (
                    <div className="flex items-center gap-1 flex-wrap">
                      {links.map((lk) => (
                        <span
                          key={lk.id}
                          className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-medium max-w-full truncate"
                          style={{
                            backgroundColor: 'var(--api-accent-soft)',
                            color: 'var(--api-accent)',
                          }}
                        >
                          <Link2 size={10} className="shrink-0" />
                          <span className="truncate">{lk.title.split('·')[0]?.trim()}</span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick interactive footer */}
                <div
                  className="pt-2.5 border-t flex items-center justify-between gap-2"
                  style={{ borderColor: 'var(--api-border)' }}
                >
                  {ratingField ? (
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() =>
                            onUpdateCell(rec.id, ratingField.id, n === rating ? 0 : n)
                          }
                          aria-label={`Rate ${n}`}
                          className="cursor-pointer"
                        >
                          <Star
                            size={12}
                            fill={n <= rating ? '#f59e0b' : 'none'}
                            color={n <= rating ? '#f59e0b' : 'var(--api-border-strong)'}
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    <span />
                  )}

                  {checkboxField && (
                    <button
                      type="button"
                      onClick={() => onUpdateCell(rec.id, checkboxField.id, !checked)}
                      className="inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer"
                      style={{ color: checked ? 'var(--api-emerald)' : 'var(--api-muted)' }}
                    >
                      <span
                        className="w-3.5 h-3.5 rounded border flex items-center justify-center"
                        style={{
                          backgroundColor: checked ? 'var(--api-emerald)' : 'transparent',
                          borderColor: checked ? 'var(--api-emerald)' : 'var(--api-border-strong)',
                          color: '#fff',
                        }}
                      >
                        {checked && <Check size={9} strokeWidth={3} />}
                      </span>
                      <span>{getFieldLabel(checkboxField, locale)}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
