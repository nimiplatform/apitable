import {
  ArrowUpDown,
  Columns3,
  Filter,
  GanttChartSquare,
  Globe,
  KanbanSquare,
  LayoutGrid,
  Monitor,
  Moon,
  Plus,
  Search,
  Sparkles,
  Sun,
  Table2,
  X,
} from 'lucide-react';
import { getFieldLabel, type UiCopy } from '@/core/i18n';
import type {
  AppLocale,
  Datasheet,
  FilterOperator,
  FilterRule,
  SortRule,
  ThemePreference,
  ViewType,
} from '@/core/types';

export interface TopToolbarProps {
  readonly datasheet: Datasheet;
  readonly visibleCount: number;
  readonly totalCount: number;
  readonly activeView: ViewType;
  readonly locale: AppLocale;
  readonly theme: ThemePreference;
  readonly copy: UiCopy;
  readonly search: string;
  readonly filter: FilterRule | null;
  readonly sort: SortRule | null;
  readonly groupFieldId: string | null;
  readonly onChangeView: (view: ViewType) => void;
  readonly onChangeSearch: (value: string) => void;
  readonly onChangeFilter: (rule: FilterRule | null) => void;
  readonly onChangeSort: (rule: SortRule | null) => void;
  readonly onChangeGroupField: (fieldId: string | null) => void;
  readonly onAddRecord: () => void;
  readonly onOpenAddField: () => void;
  readonly onToggleLocale: () => void;
  readonly onCycleTheme: () => void;
  readonly onOpenAiDrawer: () => void;
}

const VIEW_TABS: readonly {
  readonly id: ViewType;
  readonly testId: string;
  readonly icon: typeof Table2;
}[] = [
  { id: 'grid', testId: 'api-view-grid', icon: Table2 },
  { id: 'kanban', testId: 'api-view-kanban', icon: KanbanSquare },
  { id: 'gallery', testId: 'api-view-gallery', icon: LayoutGrid },
  { id: 'gantt', testId: 'api-view-gantt', icon: GanttChartSquare },
];

export function TopToolbar({
  datasheet,
  visibleCount,
  totalCount,
  activeView,
  locale,
  theme,
  copy,
  search,
  filter,
  sort,
  groupFieldId,
  onChangeView,
  onChangeSearch,
  onChangeFilter,
  onChangeSort,
  onChangeGroupField,
  onAddRecord,
  onOpenAddField,
  onToggleLocale,
  onCycleTheme,
  onOpenAiDrawer,
}: TopToolbarProps) {
  const sheetTitle = locale === 'zh' ? datasheet.nameZh || datasheet.name : datasheet.name;
  const sheetDesc =
    locale === 'zh' ? datasheet.descriptionZh || datasheet.description : datasheet.description;

  const groupableFields = datasheet.fields.filter(
    (f) => f.type === 'SingleSelect' || f.type === 'Checkbox' || f.type === 'Text',
  );

  const viewLabel = (id: ViewType) => {
    if (id === 'grid') return copy.viewGrid;
    if (id === 'kanban') return copy.viewKanban;
    if (id === 'gallery') return copy.viewGallery;
    return copy.viewGantt;
  };

  const ThemeIcon = theme === 'dark' ? Moon : theme === 'light' ? Sun : Monitor;
  const themeLabel =
    theme === 'dark' ? copy.themeDark : theme === 'light' ? copy.themeLight : copy.themeAuto;

  return (
    <header
      className="shrink-0 border-b"
      style={{
        backgroundColor: 'var(--api-surface)',
        borderColor: 'var(--api-border)',
      }}
    >
      {/* Row 1: Datasheet Title, View Switcher, Actions, Locale/Theme, AI Architect */}
      <div className="px-4 py-2.5 flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-lg leading-none" aria-hidden="true">
              {datasheet.icon}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-bold m-0 truncate">{sheetTitle}</h1>
                <span
                  data-testid="api-record-count"
                  className="px-2 py-0.5 rounded-full text-[11px] font-semibold tabular-nums shrink-0"
                  style={{
                    backgroundColor: 'var(--api-accent-soft)',
                    color: 'var(--api-accent)',
                  }}
                >
                  {totalCount}
                </span>
              </div>
              <p
                className="text-[11px] m-0 truncate max-w-md hidden xl:block"
                style={{ color: 'var(--api-muted)' }}
              >
                {sheetDesc}
              </p>
            </div>
          </div>

          {/* 4 Synchronized View Tabs */}
          <nav
            aria-label="Datasheet Views"
            className="flex items-center gap-0.5 p-0.5 rounded-lg border"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
            }}
          >
            {VIEW_TABS.map(({ id, testId, icon: Icon }) => {
              const active = activeView === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={testId}
                  onClick={() => onChangeView(id)}
                  className="px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--api-surface)' : 'transparent',
                    color: active ? 'var(--api-accent)' : 'var(--api-text-secondary)',
                    boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                    fontWeight: active ? 600 : 500,
                  }}
                >
                  <Icon size={13} />
                  <span>{viewLabel(id)}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Right Toolbar Actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onToggleLocale}
            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
            aria-label="Toggle language"
          >
            <Globe size={13} />
            <span>{locale === 'zh' ? '中文 / EN' : 'EN / 中文'}</span>
          </button>

          <button
            type="button"
            onClick={onCycleTheme}
            className="px-2.5 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
            aria-label="Cycle theme"
            title={themeLabel}
          >
            <ThemeIcon size={13} />
            <span className="hidden sm:inline">{themeLabel}</span>
          </button>

          {/* Clean on-demand AI Architect button (zero permanent status badges) */}
          <button
            type="button"
            data-testid="api-open-ai-btn"
            onClick={onOpenAiDrawer}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-opacity hover:opacity-95"
            style={{ backgroundColor: 'var(--api-accent)' }}
          >
            <Sparkles size={13} />
            <span>{copy.aiOpenBtn}</span>
          </button>
        </div>
      </div>

      {/* Row 2: View Operations Bar (Add Record, Add Field, Search, Filter, Sort, Group) */}
      <div
        className="px-4 py-2 border-t flex items-center justify-between gap-2 flex-wrap text-xs"
        style={{
          backgroundColor: 'var(--api-header-bg)',
          borderColor: 'var(--api-border)',
        }}
      >
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={onAddRecord}
            className="px-2.5 py-1.5 rounded-md font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            style={{ backgroundColor: 'var(--api-accent)' }}
          >
            <Plus size={13} />
            <span>{copy.newRecord}</span>
          </button>

          <button
            type="button"
            onClick={onOpenAddField}
            className="px-2.5 py-1.5 rounded-md border font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
          >
            <Columns3 size={13} />
            <span>{copy.newField}</span>
          </button>

          {/* Filter controls */}
          <div
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border"
            style={{
              backgroundColor: filter ? 'var(--api-accent-soft)' : 'var(--api-surface)',
              borderColor: filter ? 'var(--api-accent)' : 'var(--api-border)',
            }}
          >
            <Filter size={12} style={{ color: filter ? 'var(--api-accent)' : 'var(--api-muted)' }} />
            <select
              aria-label={copy.filterBtn}
              value={filter?.fieldId ?? ''}
              onChange={(e) => {
                const fid = e.target.value;
                if (!fid) {
                  onChangeFilter(null);
                } else {
                  onChangeFilter({
                    fieldId: fid,
                    operator: filter?.operator ?? 'contains',
                    value: filter?.value ?? '',
                  });
                }
              }}
              className="bg-transparent text-xs outline-none cursor-pointer"
              style={{ color: 'var(--api-text)' }}
            >
              <option value="">{copy.noFilter}</option>
              {datasheet.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {getFieldLabel(f, locale)}
                </option>
              ))}
            </select>

            {filter && (
              <>
                <select
                  aria-label="Filter operator"
                  value={filter.operator}
                  onChange={(e) =>
                    onChangeFilter({
                      ...filter,
                      operator: e.target.value as FilterOperator,
                    })
                  }
                  className="bg-transparent text-xs outline-none cursor-pointer"
                  style={{ color: 'var(--api-text-secondary)' }}
                >
                  <option value="contains">{locale === 'zh' ? '包含' : 'contains'}</option>
                  <option value="equals">{locale === 'zh' ? '等于' : 'equals'}</option>
                  <option value="gt">&gt;</option>
                  <option value="lt">&lt;</option>
                  <option value="is_checked">{locale === 'zh' ? '已勾选' : 'checked'}</option>
                  <option value="is_not_empty">{locale === 'zh' ? '非空' : 'not empty'}</option>
                </select>
                {filter.operator !== 'is_checked' &&
                  filter.operator !== 'is_unchecked' &&
                  filter.operator !== 'is_empty' &&
                  filter.operator !== 'is_not_empty' && (
                    <input
                      type="text"
                      value={filter.value}
                      onChange={(e) =>
                        onChangeFilter({ ...filter, value: e.target.value })
                      }
                      placeholder="…"
                      className="w-24 px-1.5 py-0.5 rounded border text-xs outline-none"
                      style={{
                        backgroundColor: 'var(--api-surface)',
                        borderColor: 'var(--api-border)',
                        color: 'var(--api-text)',
                      }}
                    />
                  )}
                <button
                  type="button"
                  onClick={() => onChangeFilter(null)}
                  aria-label={copy.clearAll}
                  className="p-0.5 cursor-pointer"
                  style={{ color: 'var(--api-muted)' }}
                >
                  <X size={12} />
                </button>
              </>
            )}
          </div>

          {/* Sort controls */}
          <div
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md border"
            style={{
              backgroundColor: sort ? 'var(--api-accent-soft)' : 'var(--api-surface)',
              borderColor: sort ? 'var(--api-accent)' : 'var(--api-border)',
            }}
          >
            <ArrowUpDown size={12} style={{ color: sort ? 'var(--api-accent)' : 'var(--api-muted)' }} />
            <select
              aria-label={copy.sortBtn}
              value={sort?.fieldId ?? ''}
              onChange={(e) => {
                const fid = e.target.value;
                if (!fid) {
                  onChangeSort(null);
                } else {
                  onChangeSort({ fieldId: fid, direction: sort?.direction ?? 'asc' });
                }
              }}
              className="bg-transparent text-xs outline-none cursor-pointer"
              style={{ color: 'var(--api-text)' }}
            >
              <option value="">{copy.noSort}</option>
              {datasheet.fields.map((f) => (
                <option key={f.id} value={f.id}>
                  {getFieldLabel(f, locale)}
                </option>
              ))}
            </select>
            {sort && (
              <button
                type="button"
                onClick={() =>
                  onChangeSort({
                    ...sort,
                    direction: sort.direction === 'asc' ? 'desc' : 'asc',
                  })
                }
                className="px-1 rounded text-[11px] font-semibold cursor-pointer"
                style={{ color: 'var(--api-accent)' }}
              >
                {sort.direction === 'asc' ? '↑' : '↓'}
              </button>
            )}
          </div>

          {/* Group By (relevant in Grid view) */}
          {activeView === 'grid' && (
            <div
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border"
              style={{
                backgroundColor: groupFieldId ? 'var(--api-accent-soft)' : 'var(--api-surface)',
                borderColor: groupFieldId ? 'var(--api-accent)' : 'var(--api-border)',
              }}
            >
              <span style={{ color: groupFieldId ? 'var(--api-accent)' : 'var(--api-muted)' }}>
                {copy.groupBtn}:
              </span>
              <select
                aria-label={copy.groupBtn}
                value={groupFieldId ?? ''}
                onChange={(e) => onChangeGroupField(e.target.value || null)}
                className="bg-transparent text-xs outline-none cursor-pointer"
                style={{ color: 'var(--api-text)' }}
              >
                <option value="">{copy.noGroup}</option>
                {groupableFields.map((f) => (
                  <option key={f.id} value={f.id}>
                    {getFieldLabel(f, locale)}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Search Input + visible count */}
        <div className="flex items-center gap-2">
          {visibleCount !== totalCount && (
            <span className="text-[11px] tabular-nums" style={{ color: 'var(--api-muted)' }}>
              {visibleCount}/{totalCount}
            </span>
          )}
          <div
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-md border"
            style={{
              backgroundColor: 'var(--api-surface)',
              borderColor: 'var(--api-border)',
            }}
          >
            <Search size={12} style={{ color: 'var(--api-muted)' }} />
            <input
              type="search"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder={copy.searchPlaceholder}
              aria-label={copy.searchPlaceholder}
              className="w-40 sm:w-52 bg-transparent text-xs outline-none"
              style={{ color: 'var(--api-text)' }}
            />
          </div>
        </div>
      </div>
    </header>
  );
}
