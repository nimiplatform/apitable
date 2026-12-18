import {
  Calculator,
  Calendar,
  CheckSquare,
  DollarSign,
  Expand,
  Hash,
  Link2,
  ListChecks,
  Plus,
  Star,
  Tag,
  Trash2,
  Type,
} from 'lucide-react';
import {
  computeColumnSummary,
  groupDatasheetRecords,
} from '@/core/datasheet';
import {
  getFieldLabel,
  SUMMARY_AGG_LABELS,
  type UiCopy,
} from '@/core/i18n';
import type {
  AppLocale,
  Datasheet,
  DatasheetRecord,
  FieldType,
  SummaryAggType,
} from '@/core/types';
import { CellRenderer } from './CellRenderer';
import { getPillTheme } from './pillColors';

export interface GridViewProps {
  readonly datasheet: Datasheet;
  readonly allDatasheets: readonly Datasheet[];
  readonly records: readonly DatasheetRecord[];
  readonly groupFieldId: string | null;
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onUpdateCell: (recordId: string, fieldId: string, value: unknown) => void;
  readonly onAddRecord: () => void;
  readonly onDeleteRecord: (recordId: string) => void;
  readonly onInspectRecord: (recordId: string) => void;
  readonly onChangeSummaryAgg: (fieldId: string, agg: SummaryAggType) => void;
  readonly onJumpToLinkedRecord: (targetDatasheetId: string, recordId: string) => void;
}

function FieldTypeIcon({ type }: { readonly type: FieldType }) {
  const props = { size: 12, className: 'shrink-0', style: { color: 'var(--api-muted)' } };
  switch (type) {
    case 'Text':
      return <Type {...props} />;
    case 'Number':
      return <Hash {...props} />;
    case 'Currency':
      return <DollarSign {...props} />;
    case 'SingleSelect':
      return <Tag {...props} />;
    case 'MultiSelect':
      return <ListChecks {...props} />;
    case 'Rating':
      return <Star {...props} />;
    case 'Checkbox':
      return <CheckSquare {...props} />;
    case 'Date':
      return <Calendar {...props} />;
    case 'Link':
      return <Link2 {...props} />;
    case 'Formula':
      return <Calculator {...props} style={{ color: 'var(--api-accent)' }} />;
  }
}

export function GridView({
  datasheet,
  allDatasheets,
  records,
  groupFieldId,
  locale,
  isDark,
  copy,
  onUpdateCell,
  onAddRecord,
  onDeleteRecord,
  onInspectRecord,
  onChangeSummaryAgg,
  onJumpToLinkedRecord,
}: GridViewProps) {
  const groups = groupDatasheetRecords(datasheet, records, groupFieldId, allDatasheets, locale);
  let rowIndex = 0;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-1 overflow-auto">
        <table className="api-grid-table w-max min-w-full">
          <thead className="sticky top-0 z-20">
            <tr>
              <th
                className="api-grid-cell sticky left-0 z-30 w-16 px-2 py-2 text-center text-[11px] font-semibold"
                style={{
                  backgroundColor: 'var(--api-header-bg)',
                  color: 'var(--api-muted)',
                }}
              >
                #
              </th>
              {datasheet.fields.map((field) => (
                <th
                  key={field.id}
                  style={{
                    width: field.width ?? 136,
                    minWidth: field.width ?? 136,
                    backgroundColor: 'var(--api-header-bg)',
                    color: 'var(--api-text-secondary)',
                  }}
                  className="api-grid-cell px-2.5 py-2 text-left text-xs font-semibold"
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <FieldTypeIcon type={field.type} />
                    <span className="truncate">{getFieldLabel(field, locale)}</span>
                  </div>
                </th>
              ))}
              <th
                className="api-grid-cell w-10 px-2 py-2"
                style={{ backgroundColor: 'var(--api-header-bg)' }}
              />
            </tr>
          </thead>

          <tbody>
            {records.length === 0 ? (
              <tr>
                <td
                  colSpan={datasheet.fields.length + 2}
                  className="py-12 text-center text-xs"
                  style={{ color: 'var(--api-muted)' }}
                >
                  {copy.emptyRecordsHint}
                </td>
              </tr>
            ) : (
              groups.map((group) => (
                <GroupRowsSection
                  key={group.key}
                  groupKey={group.key}
                  groupLabel={group.label}
                  groupColor={group.color}
                  groupRecords={group.records}
                  isGrouped={Boolean(groupFieldId)}
                  startIndex={(() => {
                    const start = rowIndex;
                    rowIndex += group.records.length;
                    return start;
                  })()}
                  datasheet={datasheet}
                  allDatasheets={allDatasheets}
                  locale={locale}
                  isDark={isDark}
                  copy={copy}
                  onUpdateCell={onUpdateCell}
                  onDeleteRecord={onDeleteRecord}
                  onInspectRecord={onInspectRecord}
                  onJumpToLinkedRecord={onJumpToLinkedRecord}
                />
              ))
            )}

            {/* Inline + Add Record row */}
            <tr>
              <td
                colSpan={datasheet.fields.length + 2}
                className="api-grid-cell px-3 py-2"
                style={{ backgroundColor: 'var(--api-surface)' }}
              >
                <button
                  type="button"
                  onClick={onAddRecord}
                  className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer"
                  style={{ color: 'var(--api-accent)' }}
                >
                  <Plus size={13} />
                  <span>{copy.newRecord}</span>
                </button>
              </td>
            </tr>
          </tbody>

          {/* Summary Footer */}
          <tfoot className="sticky bottom-0 z-20">
            <tr>
              <td
                className="api-grid-cell sticky left-0 z-30 px-2 py-1.5 text-center text-[10px] font-semibold uppercase"
                style={{
                  backgroundColor: 'var(--api-header-bg)',
                  color: 'var(--api-muted)',
                  borderTop: '1px solid var(--api-border-strong)',
                }}
              >
                {copy.summaryLabel}
              </td>
              {datasheet.fields.map((field) => {
                const agg: SummaryAggType = datasheet.summaryAggs[field.id] ?? 'none';
                const summaryVal = computeColumnSummary(datasheet, field, records, agg);
                const allowedAggs: SummaryAggType[] =
                  field.type === 'Number' ||
                  field.type === 'Currency' ||
                  field.type === 'Rating' ||
                  field.type === 'Formula'
                    ? ['none', 'sum', 'avg', 'min', 'max', 'count']
                    : field.type === 'Checkbox'
                      ? ['none', 'checked_pct', 'count']
                      : ['none', 'count', 'filled'];

                return (
                  <td
                    key={field.id}
                    className="api-grid-cell px-2 py-1.5 text-[11px] tabular-nums"
                    style={{
                      backgroundColor: 'var(--api-header-bg)',
                      borderTop: '1px solid var(--api-border-strong)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <select
                        aria-label={`Summary for ${field.name}`}
                        value={agg}
                        onChange={(e) =>
                          onChangeSummaryAgg(field.id, e.target.value as SummaryAggType)
                        }
                        className="bg-transparent text-[10px] outline-none cursor-pointer"
                        style={{ color: 'var(--api-muted)' }}
                      >
                        {allowedAggs.map((opt) => (
                          <option key={opt} value={opt}>
                            {locale === 'zh'
                              ? SUMMARY_AGG_LABELS[opt].zh
                              : SUMMARY_AGG_LABELS[opt].en}
                          </option>
                        ))}
                      </select>
                      {summaryVal && (
                        <span className="font-semibold" style={{ color: 'var(--api-text)' }}>
                          {summaryVal}
                        </span>
                      )}
                    </div>
                  </td>
                );
              })}
              <td
                className="api-grid-cell"
                style={{
                  backgroundColor: 'var(--api-header-bg)',
                  borderTop: '1px solid var(--api-border-strong)',
                }}
              />
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
}

interface GroupRowsSectionProps {
  readonly groupKey: string;
  readonly groupLabel: string;
  readonly groupColor?: import('@/core/types').SelectColor;
  readonly groupRecords: readonly DatasheetRecord[];
  readonly isGrouped: boolean;
  readonly startIndex: number;
  readonly datasheet: Datasheet;
  readonly allDatasheets: readonly Datasheet[];
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onUpdateCell: (recordId: string, fieldId: string, value: unknown) => void;
  readonly onDeleteRecord: (recordId: string) => void;
  readonly onInspectRecord: (recordId: string) => void;
  readonly onJumpToLinkedRecord: (targetDatasheetId: string, recordId: string) => void;
}

function GroupRowsSection({
  groupLabel,
  groupColor,
  groupRecords,
  isGrouped,
  startIndex,
  datasheet,
  allDatasheets,
  locale,
  isDark,
  copy,
  onUpdateCell,
  onDeleteRecord,
  onInspectRecord,
  onJumpToLinkedRecord,
}: GroupRowsSectionProps) {
  const pill = groupColor ? getPillTheme(groupColor, isDark) : null;
  return (
    <>
      {isGrouped && (
        <tr>
          <td
            colSpan={datasheet.fields.length + 2}
            className="api-grid-cell px-3 py-1.5 text-xs font-semibold"
            style={{ backgroundColor: 'var(--api-surface-subtle)' }}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="px-2 py-0.5 rounded-full text-[11px]"
                style={
                  pill
                    ? { backgroundColor: pill.bg, color: pill.fg }
                    : { backgroundColor: 'var(--api-surface)', color: 'var(--api-text)' }
                }
              >
                {groupLabel}
              </span>
              <span className="text-[11px] tabular-nums" style={{ color: 'var(--api-muted)' }}>
                {groupRecords.length}
              </span>
            </span>
          </td>
        </tr>
      )}

      {groupRecords.map((rec, idx) => (
        <tr
          key={rec.id}
          className="api-grid-row group"
          style={{ backgroundColor: 'var(--api-surface)' }}
        >
          <td
            className="api-grid-cell sticky left-0 z-10 px-1.5 py-1 text-center text-[11px] tabular-nums"
            style={{
              backgroundColor: 'var(--api-surface)',
              color: 'var(--api-muted)',
            }}
          >
            <div className="flex items-center justify-center gap-1">
              <span>{startIndex + idx + 1}</span>
              <button
                type="button"
                onClick={() => onInspectRecord(rec.id)}
                title={copy.recordDetailTitle}
                aria-label={copy.recordDetailTitle}
                className="opacity-60 hover:opacity-100 p-0.5 rounded cursor-pointer"
                style={{ color: 'var(--api-accent)' }}
              >
                <Expand size={11} />
              </button>
            </div>
          </td>

          {datasheet.fields.map((field) => (
            <td key={field.id} className="api-grid-cell p-0 align-middle">
              <CellRenderer
                datasheet={datasheet}
                allDatasheets={allDatasheets}
                record={rec}
                field={field}
                locale={locale}
                isDark={isDark}
                copy={copy}
                onUpdateCell={onUpdateCell}
                onJumpToLinkedRecord={onJumpToLinkedRecord}
              />
            </td>
          ))}

          <td className="api-grid-cell px-1.5 py-1 text-center">
            <button
              type="button"
              onClick={() => onDeleteRecord(rec.id)}
              aria-label={copy.deleteRecord}
              title={copy.deleteRecord}
              className="p-1 rounded opacity-45 hover:opacity-100 cursor-pointer"
              style={{ color: 'var(--api-rose)' }}
            >
              <Trash2 size={12} />
            </button>
          </td>
        </tr>
      ))}
    </>
  );
}
