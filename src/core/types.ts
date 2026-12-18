export type AppLocale = 'zh' | 'en';
export type ThemePreference = 'auto' | 'light' | 'dark';
export type ViewType = 'grid' | 'kanban' | 'gallery' | 'gantt';

export type FieldType =
  | 'Text'
  | 'Number'
  | 'Currency'
  | 'SingleSelect'
  | 'MultiSelect'
  | 'Rating'
  | 'Checkbox'
  | 'Date'
  | 'Link'
  | 'Formula';

export type SelectColor =
  | 'violet'
  | 'indigo'
  | 'blue'
  | 'teal'
  | 'emerald'
  | 'amber'
  | 'orange'
  | 'rose'
  | 'slate';

export interface SelectOption {
  readonly id: string;
  readonly name: string;
  readonly nameZh?: string;
  readonly color: SelectColor;
}

export interface FieldDefinition {
  readonly id: string;
  readonly name: string;
  readonly nameZh?: string;
  readonly type: FieldType;
  readonly width?: number;
  readonly options?: readonly SelectOption[];
  readonly currencySymbol?: string;
  readonly precision?: number;
  readonly unit?: string;
  readonly targetDatasheetId?: string;
  readonly formulaExpression?: string;
}

export type CellValue = string | number | boolean | readonly string[] | null;

export interface DatasheetRecord {
  readonly id: string;
  readonly cells: Readonly<Record<string, CellValue>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export type FilterOperator =
  | 'contains'
  | 'equals'
  | 'not_equals'
  | 'gt'
  | 'lt'
  | 'is_checked'
  | 'is_unchecked'
  | 'is_empty'
  | 'is_not_empty';

export interface FilterRule {
  readonly fieldId: string;
  readonly operator: FilterOperator;
  readonly value: string;
}

export interface SortRule {
  readonly fieldId: string;
  readonly direction: 'asc' | 'desc';
}

export type SummaryAggType =
  | 'none'
  | 'count'
  | 'filled'
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'checked_pct';

export interface Datasheet {
  readonly id: string;
  readonly name: string;
  readonly nameZh: string;
  readonly icon: string;
  readonly description: string;
  readonly descriptionZh: string;
  readonly fields: readonly FieldDefinition[];
  readonly records: readonly DatasheetRecord[];
  readonly kanbanFieldId?: string;
  readonly ganttStartFieldId?: string;
  readonly ganttEndFieldId?: string;
  readonly summaryAggs: Readonly<Record<string, SummaryAggType>>;
  readonly createdAt: string;
  readonly updatedAt: string;
}

export interface WorkspaceState {
  readonly version: 1;
  readonly workspaceName: string;
  readonly locale: AppLocale;
  readonly theme: ThemePreference;
  readonly activeDatasheetId: string;
  readonly activeView: ViewType;
  readonly datasheets: readonly Datasheet[];
}

export interface FormulaEvalResult {
  readonly ok: boolean;
  readonly value: string | number | boolean | null;
  readonly formatted: string;
  readonly error?: string;
}

export interface GanttBarItem {
  readonly recordId: string;
  readonly title: string;
  readonly stageLabel: string;
  readonly stageColor: SelectColor;
  readonly owner: string;
  readonly startIso: string;
  readonly endIso: string;
  readonly startDayOffset: number;
  readonly durationDays: number;
  readonly progressPct: number | null;
}

export interface GanttTimelineModel {
  readonly minDateIso: string;
  readonly maxDateIso: string;
  readonly totalDays: number;
  readonly ticks: readonly { readonly dayOffset: number; readonly iso: string; readonly label: string }[];
  readonly todayOffset: number | null;
  readonly items: readonly GanttBarItem[];
}
