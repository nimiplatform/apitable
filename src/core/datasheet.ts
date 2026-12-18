import { evaluateFormula, evaluateRecordFormulas, formatFormulaValue } from './formula';
import { getOptionLabel } from './i18n';
import { createSeedWorkspace } from './seed';
import type {
  AppLocale,
  CellValue,
  Datasheet,
  DatasheetRecord,
  FieldDefinition,
  FieldType,
  FilterRule,
  GanttBarItem,
  GanttTimelineModel,
  SelectColor,
  SelectOption,
  SortRule,
  SummaryAggType,
  WorkspaceState,
} from './types';

export { evaluateFormula, evaluateRecordFormulas, formatFormulaValue };

export const WORKSPACE_STORAGE_KEY = 'apitable.nimi.workspace.v1';

const SELECT_COLORS: readonly SelectColor[] = [
  'violet',
  'indigo',
  'blue',
  'teal',
  'emerald',
  'amber',
  'orange',
  'rose',
  'slate',
];

let idSeq = 0;

export function generateId(prefix: string): string {
  idSeq += 1;
  const rand = Math.random().toString(36).slice(2, 7);
  return `${prefix}-${Date.now().toString(36)}-${idSeq.toString(36)}${rand}`;
}

export function pickSelectColor(index: number): SelectColor {
  return SELECT_COLORS[Math.abs(index) % SELECT_COLORS.length]!;
}

export function getPrimaryField(datasheet: Datasheet): FieldDefinition {
  return datasheet.fields.find((f) => f.type === 'Text') ?? datasheet.fields[0]!;
}

export function getRecordTitle(datasheet: Datasheet, record: DatasheetRecord): string {
  const primary = getPrimaryField(datasheet);
  const raw = record.cells[primary.id];
  if (typeof raw === 'string' && raw.trim()) return raw.trim();
  if (typeof raw === 'number') return String(raw);
  return record.id;
}

export function resolveFieldByKey(
  fields: readonly FieldDefinition[],
  key: string,
): FieldDefinition | undefined {
  const needle = key.trim().toLowerCase();
  if (!needle) return undefined;
  return fields.find(
    (f) =>
      f.id.toLowerCase() === needle ||
      f.name.toLowerCase() === needle ||
      (f.nameZh && f.nameZh.toLowerCase() === needle),
  );
}

export function findSelectOption(
  field: FieldDefinition,
  raw: string,
): SelectOption | undefined {
  const needle = raw.trim().toLowerCase();
  if (!needle || !field.options) return undefined;
  return field.options.find(
    (opt) =>
      opt.id.toLowerCase() === needle ||
      opt.name.toLowerCase() === needle ||
      (opt.nameZh && opt.nameZh.toLowerCase() === needle),
  );
}

export function normalizeIsoDateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const exact = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(trimmed);
  if (exact) {
    const y = Number(exact[1]);
    const m = Number(exact[2]);
    const d = Number(exact[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  const slash = /^(\d{4})\/(\d{1,2})\/(\d{1,2})/.exec(trimmed);
  if (slash) {
    const y = Number(slash[1]);
    const m = Number(slash[2]);
    const d = Number(slash[3]);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    }
  }
  return null;
}

export function coerceCellValue(field: FieldDefinition, input: unknown): CellValue {
  if (field.type === 'Formula') return null;
  if (input === undefined || input === null || input === '') {
    if (field.type === 'Checkbox') return false;
    if (field.type === 'MultiSelect' || field.type === 'Link') return [];
    return null;
  }

  switch (field.type) {
    case 'Text':
      return String(input).trim();
    case 'Number':
    case 'Currency': {
      if (typeof input === 'number') {
        return Number.isFinite(input) ? input : null;
      }
      const cleaned = String(input).replace(/[,$¥€£\s]/g, '');
      if (!cleaned) return null;
      const num = Number(cleaned);
      return Number.isFinite(num) ? num : null;
    }
    case 'Rating': {
      const num = typeof input === 'number' ? input : Number(String(input).replace(/[^0-9.-]/g, ''));
      if (!Number.isFinite(num)) return 0;
      return Math.max(0, Math.min(5, Math.round(num)));
    }
    case 'Checkbox': {
      if (typeof input === 'boolean') return input;
      if (typeof input === 'number') return input !== 0;
      const s = String(input).trim().toLowerCase();
      return s === 'true' || s === '1' || s === 'yes' || s === '✓' || s === '是';
    }
    case 'Date': {
      return normalizeIsoDateString(String(input));
    }
    case 'SingleSelect': {
      const str = String(input).trim();
      if (!str) return null;
      const matched = findSelectOption(field, str);
      return matched ? matched.id : str;
    }
    case 'MultiSelect': {
      const parts = Array.isArray(input)
        ? input.map((v) => String(v).trim()).filter(Boolean)
        : String(input)
            .split(/[,;、]/)
            .map((v) => v.trim())
            .filter(Boolean);
      const mapped = parts.map((p) => findSelectOption(field, p)?.id ?? p);
      return Array.from(new Set(mapped));
    }
    case 'Link': {
      const parts = Array.isArray(input)
        ? input.map((v) => String(v).trim()).filter(Boolean)
        : String(input)
            .split(/[,;]/)
            .map((v) => v.trim())
            .filter(Boolean);
      return Array.from(new Set(parts));
    }
  }
}

export function resolveLinkedRecordTitles(
  field: FieldDefinition,
  value: CellValue | undefined,
  allDatasheets: readonly Datasheet[],
): readonly { readonly id: string; readonly title: string }[] {
  if (field.type !== 'Link' || !Array.isArray(value) || value.length === 0) return [];
  const targetSheet = allDatasheets.find((ds) => ds.id === field.targetDatasheetId);
  return value.map((recId) => {
    const found = targetSheet?.records.find((r) => r.id === recId);
    return {
      id: recId,
      title: found && targetSheet ? getRecordTitle(targetSheet, found) : recId,
    };
  });
}

export function formatCellForDisplay(
  datasheet: Datasheet,
  field: FieldDefinition,
  record: DatasheetRecord,
  allDatasheets: readonly Datasheet[],
  locale: AppLocale = 'en',
): string {
  if (field.type === 'Formula') {
    const res = evaluateFormula(
      field.formulaExpression ?? '',
      { fields: datasheet.fields, record, allRecords: datasheet.records },
      field,
    );
    return res.formatted;
  }

  const raw = record.cells[field.id];
  if (raw === undefined || raw === null || raw === '') return '';

  switch (field.type) {
    case 'Text':
    case 'Date':
      return String(raw);
    case 'Number': {
      const num = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(num)) return '';
      return typeof field.precision === 'number'
        ? num.toFixed(field.precision)
        : String(num);
    }
    case 'Currency': {
      const num = typeof raw === 'number' ? raw : Number(raw);
      if (!Number.isFinite(num)) return '';
      const sym = field.currencySymbol ?? '$';
      const formatted = num.toLocaleString('en-US', {
        minimumFractionDigits: field.precision ?? 0,
        maximumFractionDigits: field.precision ?? 2,
      });
      return `${sym}${formatted}`;
    }
    case 'Rating': {
      const n = typeof raw === 'number' ? Math.max(0, Math.min(5, Math.round(raw))) : 0;
      return n > 0 ? `${n}/5` : '';
    }
    case 'Checkbox':
      return raw ? 'TRUE' : 'FALSE';
    case 'SingleSelect': {
      const opt = findSelectOption(field, String(raw));
      return opt ? getOptionLabel(opt, locale) : String(raw);
    }
    case 'MultiSelect': {
      if (!Array.isArray(raw)) return '';
      return raw
        .map((id) => {
          const opt = findSelectOption(field, String(id));
          return opt ? getOptionLabel(opt, locale) : String(id);
        })
        .join(', ');
    }
    case 'Link': {
      return resolveLinkedRecordTitles(field, raw, allDatasheets)
        .map((item) => item.title)
        .join(', ');
    }
  }
}

export function createBlankRecord(
  datasheet: Datasheet,
  overrides: Readonly<Record<string, CellValue>> = {},
  nowIso = new Date().toISOString(),
): DatasheetRecord {
  const cells: Record<string, CellValue> = {};
  for (const field of datasheet.fields) {
    if (field.type === 'Formula') continue;
    if (overrides[field.id] !== undefined) {
      cells[field.id] = coerceCellValue(field, overrides[field.id]);
    } else if (field.type === 'Checkbox') {
      cells[field.id] = false;
    } else if (field.type === 'MultiSelect' || field.type === 'Link') {
      cells[field.id] = [];
    } else if (field.type === 'SingleSelect' && field.options?.[0]) {
      cells[field.id] = field.options[0].id;
    } else if (field.type === 'Rating') {
      cells[field.id] = 3;
    } else {
      cells[field.id] = null;
    }
  }
  return {
    id: generateId('rec'),
    cells,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
}

export function addRecordToDatasheet(
  datasheet: Datasheet,
  valuesByFieldKey: Readonly<Record<string, unknown>> = {},
  nowIso = new Date().toISOString(),
): { readonly datasheet: Datasheet; readonly record: DatasheetRecord } {
  // Also auto-create select options if a string value doesn't match an existing option
  let fields: FieldDefinition[] = [...datasheet.fields];
  const resolvedOverrides: Record<string, CellValue> = {};

  for (const [key, rawVal] of Object.entries(valuesByFieldKey)) {
    const fieldIdx = fields.findIndex(
      (f) =>
        f.id.toLowerCase() === key.trim().toLowerCase() ||
        f.name.toLowerCase() === key.trim().toLowerCase() ||
        (f.nameZh && f.nameZh.toLowerCase() === key.trim().toLowerCase()),
    );
    if (fieldIdx === -1) continue;
    const field = fields[fieldIdx]!;
    if (field.type === 'Formula') continue;

    if (field.type === 'SingleSelect' && typeof rawVal === 'string' && rawVal.trim()) {
      const existing = findSelectOption(field, rawVal);
      if (existing) {
        resolvedOverrides[field.id] = existing.id;
      } else {
        const newOpt: SelectOption = {
          id: generateId('opt'),
          name: rawVal.trim(),
          color: pickSelectColor((field.options?.length ?? 0) + 1),
        };
        const updatedField: FieldDefinition = {
          ...field,
          options: [...(field.options ?? []), newOpt],
        };
        fields = fields.map((f, idx) => (idx === fieldIdx ? updatedField : f));
        resolvedOverrides[field.id] = newOpt.id;
      }
      continue;
    }

    if (field.type === 'MultiSelect') {
      const rawItems = Array.isArray(rawVal)
        ? rawVal.map((v) => String(v).trim()).filter(Boolean)
        : typeof rawVal === 'string'
          ? rawVal
              .split(/[,;、]/)
              .map((v) => v.trim())
              .filter(Boolean)
          : [];
      let currentOptions = [...(field.options ?? [])];
      const optionIds: string[] = [];
      for (const item of rawItems) {
        const existing = findSelectOption({ ...field, options: currentOptions }, item);
        if (existing) {
          optionIds.push(existing.id);
        } else {
          const newOpt: SelectOption = {
            id: generateId('opt'),
            name: item,
            color: pickSelectColor(currentOptions.length),
          };
          currentOptions = [...currentOptions, newOpt];
          optionIds.push(newOpt.id);
        }
      }
      fields = fields.map((f, idx) =>
        idx === fieldIdx ? { ...field, options: currentOptions } : f,
      );
      resolvedOverrides[field.id] = Array.from(new Set(optionIds));
      continue;
    }

    resolvedOverrides[field.id] = coerceCellValue(field, rawVal);
  }

  const nextSheetBase: Datasheet = { ...datasheet, fields };
  const record = createBlankRecord(nextSheetBase, resolvedOverrides, nowIso);
  const nextDatasheet: Datasheet = {
    ...nextSheetBase,
    records: [...datasheet.records, record],
    updatedAt: nowIso,
  };
  return { datasheet: nextDatasheet, record };
}

export function updateDatasheetCell(
  datasheet: Datasheet,
  recordId: string,
  fieldId: string,
  value: unknown,
  nowIso = new Date().toISOString(),
): Datasheet {
  const field = datasheet.fields.find((f) => f.id === fieldId);
  if (!field || field.type === 'Formula') return datasheet;
  const coerced = coerceCellValue(field, value);
  return {
    ...datasheet,
    updatedAt: nowIso,
    records: datasheet.records.map((rec) =>
      rec.id === recordId
        ? {
            ...rec,
            cells: { ...rec.cells, [fieldId]: coerced },
            updatedAt: nowIso,
          }
        : rec,
    ),
  };
}

export function deleteRecordFromDatasheet(
  datasheet: Datasheet,
  recordId: string,
  nowIso = new Date().toISOString(),
): Datasheet {
  return {
    ...datasheet,
    updatedAt: nowIso,
    records: datasheet.records.filter((r) => r.id !== recordId),
  };
}

export function duplicateRecordInDatasheet(
  datasheet: Datasheet,
  recordId: string,
  nowIso = new Date().toISOString(),
): Datasheet {
  const source = datasheet.records.find((r) => r.id === recordId);
  if (!source) return datasheet;
  const primary = getPrimaryField(datasheet);
  const nextTitle = `${getRecordTitle(datasheet, source)} (Copy)`;
  const clone: DatasheetRecord = {
    id: generateId('rec'),
    cells: {
      ...source.cells,
      ...(primary.type === 'Text' ? { [primary.id]: nextTitle } : {}),
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const idx = datasheet.records.findIndex((r) => r.id === recordId);
  const nextRecords = [...datasheet.records];
  nextRecords.splice(idx + 1, 0, clone);
  return {
    ...datasheet,
    records: nextRecords,
    updatedAt: nowIso,
  };
}

export function addFieldToDatasheet(
  datasheet: Datasheet,
  spec: {
    readonly name: string;
    readonly nameZh?: string;
    readonly type: FieldType;
    readonly options?: readonly string[];
    readonly currencySymbol?: string;
    readonly formulaExpression?: string;
    readonly targetDatasheetId?: string;
    readonly unit?: string;
  },
  nowIso = new Date().toISOString(),
): { readonly datasheet: Datasheet; readonly field: FieldDefinition } {
  const fieldId = generateId('fld');
  const options: SelectOption[] | undefined =
    spec.type === 'SingleSelect' || spec.type === 'MultiSelect'
      ? (spec.options && spec.options.length > 0 ? spec.options : ['Option A', 'Option B']).map(
          (label, idx) => ({
            id: generateId('opt'),
            name: label.trim(),
            color: pickSelectColor(idx),
          }),
        )
      : undefined;

  const field: FieldDefinition = {
    id: fieldId,
    name: spec.name.trim(),
    ...(spec.nameZh?.trim() ? { nameZh: spec.nameZh.trim() } : {}),
    type: spec.type,
    width: spec.type === 'Text' ? 180 : spec.type === 'Link' ? 170 : 124,
    ...(options ? { options } : {}),
    ...(spec.type === 'Currency' ? { currencySymbol: spec.currencySymbol || '$', precision: 0 } : {}),
    ...(spec.type === 'Number' ? { precision: 0 } : {}),
    ...(spec.type === 'Formula'
      ? {
          formulaExpression: spec.formulaExpression?.trim() || '0',
          ...(spec.unit ? { unit: spec.unit } : {}),
        }
      : {}),
    ...(spec.type === 'Link' && spec.targetDatasheetId
      ? { targetDatasheetId: spec.targetDatasheetId }
      : {}),
  };

  return {
    field,
    datasheet: {
      ...datasheet,
      fields: [...datasheet.fields, field],
      updatedAt: nowIso,
    },
  };
}

export function deleteFieldFromDatasheet(
  datasheet: Datasheet,
  fieldId: string,
  nowIso = new Date().toISOString(),
): Datasheet {
  const primary = getPrimaryField(datasheet);
  if (primary.id === fieldId || datasheet.fields.length <= 1) return datasheet;
  return {
    ...datasheet,
    fields: datasheet.fields.filter((f) => f.id !== fieldId),
    records: datasheet.records.map((rec) => {
      const nextCells = { ...rec.cells };
      delete nextCells[fieldId];
      return { ...rec, cells: nextCells };
    }),
    updatedAt: nowIso,
  };
}

/**
 * Transitions a record's Kanban SingleSelect stage (directly to `targetOptionId` or by delta -1 / +1).
 */
export function transitionKanbanRecordStage(
  datasheet: Datasheet,
  recordId: string,
  stageFieldId: string,
  target: { readonly optionId?: string; readonly step?: -1 | 1 },
  nowIso = new Date().toISOString(),
): Datasheet {
  const field = datasheet.fields.find(
    (f) => f.id === stageFieldId && f.type === 'SingleSelect' && (f.options?.length ?? 0) > 0,
  );
  if (!field || !field.options) return datasheet;

  const rec = datasheet.records.find((r) => r.id === recordId);
  if (!rec) return datasheet;

  let nextOptionId = target.optionId;
  if (!nextOptionId && target.step) {
    const currentId = typeof rec.cells[stageFieldId] === 'string' ? rec.cells[stageFieldId] : null;
    const currentIdx = field.options.findIndex((o) => o.id === currentId);
    const nextIdx =
      currentIdx === -1
        ? 0
        : Math.max(0, Math.min(field.options.length - 1, currentIdx + target.step));
    nextOptionId = field.options[nextIdx]?.id;
  }

  if (!nextOptionId || !field.options.some((o) => o.id === nextOptionId)) {
    return datasheet;
  }

  return updateDatasheetCell(datasheet, recordId, stageFieldId, nextOptionId, nowIso);
}

export function getKanbanField(datasheet: Datasheet): FieldDefinition | undefined {
  if (datasheet.kanbanFieldId) {
    const explicit = datasheet.fields.find(
      (f) => f.id === datasheet.kanbanFieldId && f.type === 'SingleSelect',
    );
    if (explicit) return explicit;
  }
  return datasheet.fields.find((f) => f.type === 'SingleSelect');
}

export interface KanbanColumnGroup {
  readonly option: SelectOption;
  readonly records: readonly DatasheetRecord[];
}

export function buildKanbanColumns(
  datasheet: Datasheet,
  records: readonly DatasheetRecord[],
  stageFieldId?: string,
): { readonly field: FieldDefinition | null; readonly columns: readonly KanbanColumnGroup[] } {
  const field =
    (stageFieldId
      ? datasheet.fields.find((f) => f.id === stageFieldId && f.type === 'SingleSelect')
      : undefined) ?? getKanbanField(datasheet);

  if (!field || !field.options || field.options.length === 0) {
    return { field: null, columns: [] };
  }

  const buckets = new Map<string, DatasheetRecord[]>();
  for (const opt of field.options) {
    buckets.set(opt.id, []);
  }
  const uncategorized: DatasheetRecord[] = [];

  for (const rec of records) {
    const raw = rec.cells[field.id];
    const id = typeof raw === 'string' ? raw : '';
    const bucket = buckets.get(id);
    if (bucket) {
      bucket.push(rec);
    } else {
      uncategorized.push(rec);
    }
  }

  const columns: KanbanColumnGroup[] = field.options.map((option) => ({
    option,
    records: buckets.get(option.id) ?? [],
  }));

  if (uncategorized.length > 0) {
    columns.push({
      option: { id: '__uncategorized__', name: 'Uncategorized', nameZh: '未分类', color: 'slate' },
      records: uncategorized,
    });
  }

  return { field, columns };
}

function getComparableCellValue(
  datasheet: Datasheet,
  field: FieldDefinition,
  record: DatasheetRecord,
  allDatasheets: readonly Datasheet[],
): string | number | boolean | null {
  if (field.type === 'Formula') {
    const res = evaluateFormula(
      field.formulaExpression ?? '',
      { fields: datasheet.fields, record, allRecords: datasheet.records },
      field,
    );
    return res.ok ? res.value : null;
  }
  const raw = record.cells[field.id];
  if (raw === undefined || raw === null) return null;
  if (field.type === 'Number' || field.type === 'Currency' || field.type === 'Rating') {
    return typeof raw === 'number' ? raw : Number(raw);
  }
  if (field.type === 'Checkbox') {
    return Boolean(raw);
  }
  return formatCellForDisplay(datasheet, field, record, allDatasheets, 'en');
}

export function matchesFilterRule(
  datasheet: Datasheet,
  record: DatasheetRecord,
  rule: FilterRule,
  allDatasheets: readonly Datasheet[],
): boolean {
  const field = datasheet.fields.find((f) => f.id === rule.fieldId);
  if (!field) return true;

  const val = getComparableCellValue(datasheet, field, record, allDatasheets);
  const rawCell = record.cells[field.id];
  const displayEn = formatCellForDisplay(datasheet, field, record, allDatasheets, 'en');
  const displayZh = formatCellForDisplay(datasheet, field, record, allDatasheets, 'zh');
  const needle = rule.value.trim().toLowerCase();

  switch (rule.operator) {
    case 'is_empty':
      return (
        val === null ||
        val === '' ||
        (Array.isArray(rawCell) && rawCell.length === 0)
      );
    case 'is_not_empty':
      return !(
        val === null ||
        val === '' ||
        (Array.isArray(rawCell) && rawCell.length === 0)
      );
    case 'is_checked':
      return Boolean(rawCell);
    case 'is_unchecked':
      return !rawCell;
    case 'contains':
      if (!needle) return true;
      return (
        displayEn.toLowerCase().includes(needle) ||
        displayZh.toLowerCase().includes(needle) ||
        String(rawCell ?? '').toLowerCase().includes(needle)
      );
    case 'equals':
      if (!needle) return true;
      return (
        displayEn.toLowerCase() === needle ||
        displayZh.toLowerCase() === needle ||
        String(rawCell ?? '').toLowerCase() === needle
      );
    case 'not_equals':
      if (!needle) return true;
      return (
        displayEn.toLowerCase() !== needle &&
        displayZh.toLowerCase() !== needle &&
        String(rawCell ?? '').toLowerCase() !== needle
      );
    case 'gt': {
      const target = Number(needle);
      if (!Number.isFinite(target)) return true;
      return typeof val === 'number' && val > target;
    }
    case 'lt': {
      const target = Number(needle);
      if (!Number.isFinite(target)) return true;
      return typeof val === 'number' && val < target;
    }
  }
}

export function queryDatasheetRecords(
  datasheet: Datasheet,
  allDatasheets: readonly Datasheet[],
  options: {
    readonly search?: string;
    readonly filter?: FilterRule | null;
    readonly sort?: SortRule | null;
  } = {},
): readonly DatasheetRecord[] {
  const searchNeedle = options.search?.trim().toLowerCase() ?? '';

  let rows = datasheet.records.filter((rec) => {
    if (options.filter && !matchesFilterRule(datasheet, rec, options.filter, allDatasheets)) {
      return false;
    }
    if (searchNeedle) {
      const matched = datasheet.fields.some((field) => {
        const en = formatCellForDisplay(datasheet, field, rec, allDatasheets, 'en').toLowerCase();
        const zh = formatCellForDisplay(datasheet, field, rec, allDatasheets, 'zh').toLowerCase();
        return en.includes(searchNeedle) || zh.includes(searchNeedle);
      });
      if (!matched) return false;
    }
    return true;
  });

  if (options.sort) {
    const sortField = datasheet.fields.find((f) => f.id === options.sort?.fieldId);
    if (sortField) {
      const dir = options.sort.direction === 'desc' ? -1 : 1;
      rows = [...rows].sort((a, b) => {
        const va = getComparableCellValue(datasheet, sortField, a, allDatasheets);
        const vb = getComparableCellValue(datasheet, sortField, b, allDatasheets);
        if (va === vb) return 0;
        if (va === null) return 1;
        if (vb === null) return -1;
        if (typeof va === 'number' && typeof vb === 'number') {
          return (va - vb) * dir;
        }
        if (typeof va === 'boolean' && typeof vb === 'boolean') {
          return (Number(va) - Number(vb)) * dir;
        }
        return String(va).localeCompare(String(vb)) * dir;
      });
    }
  }

  return rows;
}

export interface RecordGroupBucket {
  readonly key: string;
  readonly label: string;
  readonly color?: SelectColor;
  readonly records: readonly DatasheetRecord[];
}

export function groupDatasheetRecords(
  datasheet: Datasheet,
  records: readonly DatasheetRecord[],
  groupFieldId: string | null,
  allDatasheets: readonly Datasheet[],
  locale: AppLocale,
): readonly RecordGroupBucket[] {
  if (!groupFieldId) {
    return [{ key: '__all__', label: '', records }];
  }
  const field = datasheet.fields.find((f) => f.id === groupFieldId);
  if (!field) {
    return [{ key: '__all__', label: '', records }];
  }

  const buckets = new Map<string, { label: string; color?: SelectColor; records: DatasheetRecord[] }>();

  if (field.type === 'SingleSelect' && field.options) {
    for (const opt of field.options) {
      buckets.set(opt.id, {
        label: getOptionLabel(opt, locale),
        color: opt.color,
        records: [],
      });
    }
  }

  for (const rec of records) {
    const raw = rec.cells[field.id];
    let key: string;
    let label: string;
    let color: SelectColor | undefined;

    if (field.type === 'SingleSelect' && typeof raw === 'string') {
      const opt = findSelectOption(field, raw);
      key = opt?.id ?? '__empty__';
      label = opt ? getOptionLabel(opt, locale) : locale === 'zh' ? '未设置' : 'Unset';
      color = opt?.color ?? 'slate';
    } else if (field.type === 'Checkbox') {
      key = raw ? 'checked' : 'unchecked';
      label = raw
        ? locale === 'zh'
          ? '已勾选'
          : 'Checked'
        : locale === 'zh'
          ? '未勾选'
          : 'Unchecked';
      color = raw ? 'emerald' : 'slate';
    } else {
      const disp = formatCellForDisplay(datasheet, field, rec, allDatasheets, locale);
      key = disp || '__empty__';
      label = disp || (locale === 'zh' ? '空值' : 'Empty');
      color = 'slate';
    }

    const existing = buckets.get(key);
    if (existing) {
      existing.records.push(rec);
    } else {
      buckets.set(key, { label, color, records: [rec] });
    }
  }

  return Array.from(buckets.entries())
    .filter(([, group]) => group.records.length > 0)
    .map(([key, group]) => ({ key, ...group }));
}

export function computeColumnSummary(
  datasheet: Datasheet,
  field: FieldDefinition,
  records: readonly DatasheetRecord[],
  agg: SummaryAggType,
): string {
  if (agg === 'none') return '';
  if (agg === 'count') return `${records.length}`;

  if (agg === 'filled') {
    const filled = records.filter((r) => {
      if (field.type === 'Formula') return true;
      const v = r.cells[field.id];
      return v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0);
    }).length;
    return `${filled}/${records.length}`;
  }

  if (agg === 'checked_pct') {
    if (records.length === 0) return '0%';
    const checked = records.filter((r) => Boolean(r.cells[field.id])).length;
    return `${Math.round((checked / records.length) * 100)}%`;
  }

  // Numeric aggregations (Number, Currency, Rating, Formula)
  const nums: number[] = [];
  for (const rec of records) {
    if (field.type === 'Formula') {
      const res = evaluateFormula(
        field.formulaExpression ?? '',
        { fields: datasheet.fields, record: rec, allRecords: datasheet.records },
        field,
      );
      if (res.ok && typeof res.value === 'number' && Number.isFinite(res.value)) {
        nums.push(res.value);
      }
    } else {
      const v = rec.cells[field.id];
      if (typeof v === 'number' && Number.isFinite(v)) {
        nums.push(v);
      }
    }
  }

  if (nums.length === 0) return '—';

  let out = 0;
  if (agg === 'sum') out = nums.reduce((a, b) => a + b, 0);
  else if (agg === 'avg') out = nums.reduce((a, b) => a + b, 0) / nums.length;
  else if (agg === 'min') out = Math.min(...nums);
  else if (agg === 'max') out = Math.max(...nums);

  const rounded = Math.round(out * 100) / 100;
  if (field.type === 'Currency') {
    const sym = field.currencySymbol ?? '$';
    return `${sym}${rounded.toLocaleString('en-US')}`;
  }
  if (field.unit) {
    return `${rounded}${field.unit}`;
  }
  return `${rounded}`;
}

// ---------------------------------------------------------------------------
// Gantt Timeline Date Range Math
// ---------------------------------------------------------------------------

export function parseIsoDateToUtcDay(iso: string | null | undefined): number | null {
  if (!iso || typeof iso !== 'string') return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return null;
  const ms = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isFinite(ms) ? Math.floor(ms / 86_400_000) : null;
}

export function utcDayToIsoDate(utcDay: number): string {
  const date = new Date(utcDay * 86_400_000);
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function diffIsoDays(startIso: string, endIso: string): number {
  const a = parseIsoDateToUtcDay(startIso);
  const b = parseIsoDateToUtcDay(endIso);
  if (a === null || b === null) return 0;
  return b - a;
}

export function addIsoDays(iso: string, deltaDays: number): string {
  const day = parseIsoDateToUtcDay(iso);
  if (day === null) return iso;
  return utcDayToIsoDate(day + deltaDays);
}

export function getGanttDateFields(datasheet: Datasheet): {
  readonly startField: FieldDefinition | null;
  readonly endField: FieldDefinition | null;
} {
  const dateFields = datasheet.fields.filter((f) => f.type === 'Date');
  const startField =
    (datasheet.ganttStartFieldId
      ? dateFields.find((f) => f.id === datasheet.ganttStartFieldId)
      : undefined) ?? dateFields[0] ?? null;
  const endField =
    (datasheet.ganttEndFieldId
      ? dateFields.find((f) => f.id === datasheet.ganttEndFieldId)
      : undefined) ??
    dateFields.find((f) => f.id !== startField?.id) ??
    startField;
  return { startField, endField };
}

export function computeGanttTimeline(
  datasheet: Datasheet,
  records: readonly DatasheetRecord[],
  locale: AppLocale = 'en',
  referenceTodayIso = '2026-06-24',
): GanttTimelineModel {
  const { startField, endField } = getGanttDateFields(datasheet);
  if (!startField || !endField) {
    return {
      minDateIso: referenceTodayIso,
      maxDateIso: addIsoDays(referenceTodayIso, 30),
      totalDays: 30,
      ticks: [],
      todayOffset: 0,
      items: [],
    };
  }

  const stageField = getKanbanField(datasheet);
  const ownerField = datasheet.fields.find(
    (f) => f.type === 'Text' && f.id !== getPrimaryField(datasheet).id,
  );
  const progressField = datasheet.fields.find(
    (f) => f.type === 'Formula' && f.unit === '%',
  );

  interface RawBar {
    readonly record: DatasheetRecord;
    readonly startDay: number;
    readonly endDay: number;
  }

  const rawBars: RawBar[] = [];
  for (const rec of records) {
    const startVal = rec.cells[startField.id];
    const endVal = rec.cells[endField.id];
    const sDay = parseIsoDateToUtcDay(typeof startVal === 'string' ? startVal : null);
    const eDay = parseIsoDateToUtcDay(typeof endVal === 'string' ? endVal : null);
    if (sDay === null && eDay === null) continue;
    const normalizedStart = sDay ?? eDay!;
    const normalizedEnd = Math.max(normalizedStart, eDay ?? sDay!);
    rawBars.push({ record: rec, startDay: normalizedStart, endDay: normalizedEnd });
  }

  if (rawBars.length === 0) {
    return {
      minDateIso: referenceTodayIso,
      maxDateIso: addIsoDays(referenceTodayIso, 30),
      totalDays: 30,
      ticks: [],
      todayOffset: 0,
      items: [],
    };
  }

  const minRaw = Math.min(...rawBars.map((b) => b.startDay));
  const maxRaw = Math.max(...rawBars.map((b) => b.endDay));
  const minDay = minRaw - 2;
  const maxDay = Math.max(maxRaw + 4, minDay + 21);
  const totalDays = maxDay - minDay + 1;

  const tickStep = totalDays > 45 ? 7 : 5;
  const ticks: { dayOffset: number; iso: string; label: string }[] = [];
  for (let offset = 0; offset < totalDays; offset += tickStep) {
    const iso = utcDayToIsoDate(minDay + offset);
    ticks.push({
      dayOffset: offset,
      iso,
      label: iso.slice(5),
    });
  }

  const todayDay = parseIsoDateToUtcDay(referenceTodayIso);
  const todayOffset =
    todayDay !== null && todayDay >= minDay && todayDay <= maxDay ? todayDay - minDay : null;

  const items: GanttBarItem[] = rawBars.map(({ record, startDay, endDay }) => {
    let stageLabel = '';
    let stageColor: SelectColor = 'violet';
    if (stageField) {
      const rawStage = record.cells[stageField.id];
      const opt = typeof rawStage === 'string' ? findSelectOption(stageField, rawStage) : undefined;
      if (opt) {
        stageLabel = getOptionLabel(opt, locale);
        stageColor = opt.color;
      }
    }
    const owner =
      ownerField && typeof record.cells[ownerField.id] === 'string'
        ? (record.cells[ownerField.id] as string)
        : '';

    let progressPct: number | null = null;
    if (progressField) {
      const res = evaluateFormula(
        progressField.formulaExpression ?? '',
        { fields: datasheet.fields, record, allRecords: datasheet.records },
        progressField,
      );
      if (res.ok && typeof res.value === 'number' && Number.isFinite(res.value)) {
        progressPct = Math.max(0, Math.min(100, Math.round(res.value)));
      }
    }

    return {
      recordId: record.id,
      title: getRecordTitle(datasheet, record),
      stageLabel,
      stageColor,
      owner,
      startIso: utcDayToIsoDate(startDay),
      endIso: utcDayToIsoDate(endDay),
      startDayOffset: startDay - minDay,
      durationDays: endDay - startDay + 1,
      progressPct,
    };
  });

  return {
    minDateIso: utcDayToIsoDate(minDay),
    maxDateIso: utcDayToIsoDate(maxDay),
    totalDays,
    ticks,
    todayOffset,
    items,
  };
}

export function nudgeRecordSchedule(
  datasheet: Datasheet,
  recordId: string,
  delta: { readonly shiftDays?: number; readonly extendEndDays?: number },
  nowIso = new Date().toISOString(),
): Datasheet {
  const { startField, endField } = getGanttDateFields(datasheet);
  if (!startField || !endField) return datasheet;
  const rec = datasheet.records.find((r) => r.id === recordId);
  if (!rec) return datasheet;

  const startVal = rec.cells[startField.id];
  const endVal = rec.cells[endField.id];
  const startDay = parseIsoDateToUtcDay(typeof startVal === 'string' ? startVal : null);
  const endDay = parseIsoDateToUtcDay(typeof endVal === 'string' ? endVal : null);
  if (startDay === null || endDay === null) return datasheet;

  const shift = delta.shiftDays ?? 0;
  const extend = delta.extendEndDays ?? 0;
  const nextStart = startDay + shift;
  const nextEnd = Math.max(nextStart, endDay + shift + extend);

  return {
    ...datasheet,
    updatedAt: nowIso,
    records: datasheet.records.map((r) =>
      r.id === recordId
        ? {
            ...r,
            cells: {
              ...r.cells,
              [startField.id]: utcDayToIsoDate(nextStart),
              [endField.id]: utcDayToIsoDate(nextEnd),
            },
            updatedAt: nowIso,
          }
        : r,
    ),
  };
}

// ---------------------------------------------------------------------------
// CSV & JSON Portability
// ---------------------------------------------------------------------------

function escapeCsvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export function exportDatasheetToCsv(
  datasheet: Datasheet,
  allDatasheets: readonly Datasheet[],
): string {
  const headers = datasheet.fields.map((f) => escapeCsvCell(f.name));
  const lines: string[] = [headers.join(',')];

  for (const rec of datasheet.records) {
    const cols = datasheet.fields.map((field) => {
      if (field.type === 'Formula') {
        const res = evaluateFormula(
          field.formulaExpression ?? '',
          { fields: datasheet.fields, record: rec, allRecords: datasheet.records },
          field,
        );
        return escapeCsvCell(res.formatted);
      }
      if (field.type === 'Currency') {
        const raw = rec.cells[field.id];
        return escapeCsvCell(typeof raw === 'number' ? String(raw) : '');
      }
      if (field.type === 'Rating') {
        const raw = rec.cells[field.id];
        return escapeCsvCell(typeof raw === 'number' ? String(raw) : '');
      }
      if (field.type === 'Link') {
        const raw = rec.cells[field.id];
        return escapeCsvCell(Array.isArray(raw) ? raw.join('; ') : '');
      }
      return escapeCsvCell(formatCellForDisplay(datasheet, field, rec, allDatasheets, 'en'));
    });
    lines.push(cols.join(','));
  }

  return lines.join('\r\n');
}

export function parseCsv(csvText: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;
  const text = csvText.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field);
      field = '';
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      row.push(field);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      field = '';
    } else if (ch === '\n') {
      row.push(field);
      if (row.some((c) => c.trim().length > 0)) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim().length > 0)) {
    rows.push(row);
  }
  return rows;
}

export function importCsvIntoDatasheet(
  datasheet: Datasheet,
  csvText: string,
  nowIso = new Date().toISOString(),
): { readonly datasheet: Datasheet; readonly importedCount: number } {
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    return { datasheet, importedCount: 0 };
  }
  const headers = rows[0]!.map((h) => h.trim());
  let current = datasheet;
  let importedCount = 0;

  for (let r = 1; r < rows.length; r += 1) {
    const cols = rows[r]!;
    const values: Record<string, unknown> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const header = headers[c];
      const cellStr = cols[c] ?? '';
      if (!header) continue;
      const field = resolveFieldByKey(current.fields, header);
      if (!field || field.type === 'Formula') continue;
      values[field.id] = cellStr;
    }
    if (Object.keys(values).length > 0) {
      const res = addRecordToDatasheet(current, values, nowIso);
      current = res.datasheet;
      importedCount += 1;
    }
  }

  return { datasheet: current, importedCount };
}

export function exportWorkspaceToJson(workspace: WorkspaceState): string {
  return JSON.stringify(workspace, null, 2);
}

export function importWorkspaceFromJson(jsonText: string): WorkspaceState | null {
  try {
    const parsed: unknown = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const obj = parsed as Partial<WorkspaceState>;
    if (!Array.isArray(obj.datasheets) || obj.datasheets.length === 0) return null;
    const validSheets = obj.datasheets.filter(
      (ds): ds is Datasheet =>
        Boolean(
          ds &&
            typeof ds === 'object' &&
            typeof ds.id === 'string' &&
            typeof ds.name === 'string' &&
            Array.isArray(ds.fields) &&
            ds.fields.length > 0 &&
            Array.isArray(ds.records),
        ),
    );
    if (validSheets.length === 0) return null;
    const activeId =
      typeof obj.activeDatasheetId === 'string' &&
      validSheets.some((s) => s.id === obj.activeDatasheetId)
        ? obj.activeDatasheetId
        : validSheets[0]!.id;
    const validViews = new Set(['grid', 'kanban', 'gallery', 'gantt']);
    const activeView =
      typeof obj.activeView === 'string' && validViews.has(obj.activeView)
        ? (obj.activeView as WorkspaceState['activeView'])
        : 'grid';
    return {
      version: 1,
      workspaceName:
        typeof obj.workspaceName === 'string' && obj.workspaceName.trim()
          ? obj.workspaceName.trim()
          : 'APITable Space',
      locale: obj.locale === 'en' ? 'en' : 'zh',
      theme: obj.theme === 'light' || obj.theme === 'dark' ? obj.theme : 'auto',
      activeDatasheetId: activeId,
      activeView,
      datasheets: validSheets,
    };
  } catch {
    return null;
  }
}

export function loadWorkspace(): WorkspaceState {
  if (typeof window === 'undefined' || !window.localStorage) {
    return createSeedWorkspace();
  }
  try {
    const raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (!raw) return createSeedWorkspace();
    const parsed = importWorkspaceFromJson(raw);
    return parsed ?? createSeedWorkspace();
  } catch {
    return createSeedWorkspace();
  }
}

export function saveWorkspace(workspace: WorkspaceState): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(workspace));
  } catch {
    // Ignore storage quota issues in restricted browsers
  }
}

export function resetWorkspace(): WorkspaceState {
  const seed = createSeedWorkspace();
  saveWorkspace(seed);
  return seed;
}
