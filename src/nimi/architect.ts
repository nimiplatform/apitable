import type { NimiLocalAppTextMessage } from '@nimiplatform/sdk/app';
import {
  addRecordToDatasheet,
  generateId,
  pickSelectColor,
} from '@/core/datasheet';
import type {
  AppLocale,
  Datasheet,
  FieldDefinition,
  FieldType,
  SelectOption,
  WorkspaceState,
} from '@/core/types';
import { APITABLE_AI_MAX_TOKENS } from './runtime';

export { APITABLE_AI_MAX_TOKENS };

export type ArchitectMode = 'records' | 'new-datasheet';

export const SAMPLE_RECORDS_PROMPTS: Record<AppLocale, string> = {
  en: 'Generate 4 Q3 launch milestones for Product Roadmap with owner, priority, dates, and story points',
  zh: '为产品路线图（Product Roadmap）生成 4 条 Q3 发布里程碑，包含负责人、优先级、开始/截止日期、预算和故事点进度。',
};

export const SAMPLE_NEW_SHEET_PROMPTS: Record<AppLocale, string> = {
  en: 'Design a SaaS Enterprise Sales CRM datasheet with Deal Name, Stage, Owner, Deal Value, Probability, Weighted Revenue formula, Expected Close Date, and 4 realistic records',
  zh: '设计一张「企业级销售线索 CRM」多维数据表，包含商机名称、销售阶段、负责人、合同金额、赢单概率、加权预期收入公式列、预计签约日期，并附带 4 条示例商机记录。',
};

export interface ArchitectFieldSpec {
  readonly name: string;
  readonly nameZh?: string;
  readonly type: FieldType;
  readonly options?: readonly string[];
  readonly currencySymbol?: string;
  readonly formulaExpression?: string;
  readonly unit?: string;
}

export interface ArchitectNewDatasheetSpec {
  readonly name: string;
  readonly nameZh: string;
  readonly icon: string;
  readonly description: string;
  readonly fields: readonly ArchitectFieldSpec[];
  readonly records: readonly Readonly<Record<string, unknown>>[];
}

export interface ArchitectDraft {
  readonly kind: 'records' | 'new-datasheet';
  readonly summary: string;
  readonly records: readonly Readonly<Record<string, unknown>>[];
  readonly newDatasheet?: ArchitectNewDatasheetSpec;
}

export interface ParsedArchitectResult {
  readonly valid: boolean;
  readonly draft: ArchitectDraft | null;
  readonly errorSummary: string | null;
}

const VALID_FIELD_TYPES = new Set<FieldType>([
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
]);

/**
 * Extracts a JSON object payload from fenced ```json blocks or mixed prose output.
 */
export function extractFencedJson(rawText: string): string | null {
  const trimmed = rawText.trim();
  if (!trimmed) return null;

  const fencedMatches = [...trimmed.matchAll(/```(?:json)?\s*([\s\S]*?)```/gi)];
  for (const match of fencedMatches) {
    const inner = match[1]?.trim();
    if (inner && inner.startsWith('{') && inner.endsWith('}')) {
      return inner;
    }
  }
  for (const match of fencedMatches) {
    const inner = match[1]?.trim();
    if (inner) {
      const first = inner.indexOf('{');
      const last = inner.lastIndexOf('}');
      if (first !== -1 && last > first) {
        return inner.slice(first, last + 1);
      }
    }
  }

  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return null;
}

function repairControlCharsInJsonStrings(jsonText: string): string {
  let out = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < jsonText.length; i += 1) {
    const ch = jsonText[i]!;
    if (inString) {
      if (escaped) {
        out += ch;
        escaped = false;
      } else if (ch === '\\') {
        out += ch;
        escaped = true;
      } else if (ch === '"') {
        out += ch;
        inString = false;
      } else if (ch === '\n') {
        out += '\\n';
      } else if (ch === '\r') {
        out += '\\r';
      } else if (ch === '\t') {
        out += '\\t';
      } else {
        out += ch;
      }
    } else {
      if (ch === '"') {
        inString = true;
      }
      out += ch;
    }
  }
  return out;
}

function parseJsonObjectLenient(rawText: string): Record<string, unknown> | null {
  const candidates: string[] = [];
  const extracted = extractFencedJson(rawText);
  if (extracted) {
    candidates.push(extracted);
    candidates.push(repairControlCharsInJsonStrings(extracted));
  }
  const trimmed = rawText.trim();
  if (trimmed && trimmed !== extracted) {
    candidates.push(trimmed);
    candidates.push(repairControlCharsInJsonStrings(trimmed));
  }

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // Try next candidate
    }
  }
  return null;
}

export function buildGenerateRecordsMessages(
  brief: string,
  activeDatasheet: Datasheet,
  locale: AppLocale,
): readonly NimiLocalAppTextMessage[] {
  const editableFields = activeDatasheet.fields
    .filter((f) => f.type !== 'Formula' && f.type !== 'Link')
    .map((f) => ({
      name: f.name,
      nameZh: f.nameZh ?? f.name,
      type: f.type,
      ...(f.options ? { options: f.options.map((o) => o.name) } : {}),
      ...(f.currencySymbol ? { currencySymbol: f.currencySymbol } : {}),
    }));

  const systemPrompt = [
    'You are the APITable (维格表) AI Datasheet Architect.',
    'Generate realistic, structured records matching the active datasheet schema and the user brief.',
    'Use exact English field names from the provided schema as keys in each record object.',
    'For SingleSelect fields, choose from the provided option names when possible.',
    'For MultiSelect fields, return an array of option names.',
    'For Date fields, strictly use YYYY-MM-DD format.',
    'For Rating fields, use integers 1 to 5. For Checkbox fields, use booleans.',
    'Return ONLY a strict ```json``` fenced block matching this schema:',
    '{',
    '  "summary": "1 concise sentence describing the generated records.",',
    '  "records": [',
    '    { "Milestone": "...", "Stage": "In Progress", "Priority": "P0", "Owner": "...", "Done": 6, "Total": 12, "Start": "2026-07-05", "End": "2026-07-22" }',
    '  ]',
    '}',
  ].join('\n');

  const userMessage = [
    `Active Datasheet: ${activeDatasheet.nameZh} (${activeDatasheet.name})`,
    `Preferred Language: ${locale}`,
    '',
    `Brief:\n${brief.trim()}`,
    '',
    `Editable Schema Fields:\n${JSON.stringify(editableFields, null, 2)}`,
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userMessage },
  ];
}

export function buildNewDatasheetMessages(
  brief: string,
  locale: AppLocale,
): readonly NimiLocalAppTextMessage[] {
  const systemPrompt = [
    'You are the APITable (维格表) AI Datasheet Architect.',
    'Design a complete multidimensional datasheet with typed columns (including at least one SingleSelect, Date pair for Gantt, and a deterministic Formula column) plus 3-5 realistic records.',
    'Allowed field types: Text, Number, Currency, SingleSelect, MultiSelect, Rating, Checkbox, Date, Formula.',
    'Formula syntax supports {Field Name}, +, -, *, /, SUM(), AVG(), IF(), ROUND().',
    'Return ONLY a strict ```json``` fenced block matching this schema:',
    '{',
    '  "summary": "1 concise sentence describing the new datasheet.",',
    '  "newDatasheet": {',
    '    "name": "English Datasheet Name",',
    '    "nameZh": "中文数据表名称",',
    '    "icon": "📊",',
    '    "description": "Concise datasheet purpose",',
    '    "fields": [',
    '      { "name": "Item", "nameZh": "项目名称", "type": "Text" },',
    '      { "name": "Stage", "nameZh": "阶段", "type": "SingleSelect", "options": ["Todo", "Doing", "Done"] },',
    '      { "name": "Value", "nameZh": "金额", "type": "Currency", "currencySymbol": "$" },',
    '      { "name": "Probability", "nameZh": "概率", "type": "Number" },',
    '      { "name": "Weighted", "nameZh": "加权金额", "type": "Formula", "formulaExpression": "ROUND({Value} * {Probability} / 100, 0)" },',
    '      { "name": "Start", "nameZh": "开始日期", "type": "Date" },',
    '      { "name": "End", "nameZh": "结束日期", "type": "Date" }',
    '    ],',
    '    "records": [',
    '      { "Item": "Acme Expansion", "Stage": "Doing", "Value": 42000, "Probability": 70, "Start": "2026-07-01", "End": "2026-07-20" }',
    '    ]',
    '  }',
    '}',
  ].join('\n');

  const userMessage = [
    `Preferred Language: ${locale}`,
    '',
    `Workspace Datasheet Brief:\n${brief.trim()}`,
  ].join('\n');

  return [
    { role: 'system', text: systemPrompt },
    { role: 'user', text: userMessage },
  ];
}

function normalizeRecordMap(item: unknown): Record<string, unknown> | null {
  if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
  const obj = item as Record<string, unknown>;
  const source =
    obj.cells && typeof obj.cells === 'object' && !Array.isArray(obj.cells)
      ? (obj.cells as Record<string, unknown>)
      : obj;
  const entries = Object.entries(source).filter(
    ([k, v]) => k.trim().length > 0 && v !== undefined,
  );
  if (entries.length === 0) return null;
  return Object.fromEntries(entries);
}

/**
 * Parses and validates AI Datasheet Architect JSON responses containing either
 * `records[]` for the active datasheet or a complete `newDatasheet` specification.
 */
export function parseArchitectResponse(rawText: string): ParsedArchitectResult {
  const obj = parseJsonObjectLenient(rawText);
  if (!obj) {
    return {
      valid: false,
      draft: null,
      errorSummary:
        'Could not parse a valid structured JSON response from AI Datasheet Architect. Please retry.',
    };
  }

  const summary =
    typeof obj.summary === 'string' && obj.summary.trim()
      ? obj.summary.trim()
      : 'Generated structured datasheet data.';

  // Branch A: newDatasheet
  const rawNew = obj.newDatasheet ?? obj.datasheet;
  if (rawNew && typeof rawNew === 'object' && !Array.isArray(rawNew)) {
    const ds = rawNew as Record<string, unknown>;
    const name = typeof ds.name === 'string' && ds.name.trim() ? ds.name.trim() : '';
    const nameZh =
      typeof ds.nameZh === 'string' && ds.nameZh.trim() ? ds.nameZh.trim() : name;
    const rawFields = Array.isArray(ds.fields) ? ds.fields : [];
    const fields: ArchitectFieldSpec[] = [];

    for (const f of rawFields) {
      if (!f || typeof f !== 'object') continue;
      const fo = f as Record<string, unknown>;
      const fname = typeof fo.name === 'string' ? fo.name.trim() : '';
      if (!fname) continue;
      const rawType = typeof fo.type === 'string' ? fo.type.trim() : 'Text';
      const type: FieldType = VALID_FIELD_TYPES.has(rawType as FieldType)
        ? (rawType as FieldType)
        : 'Text';
      const options = Array.isArray(fo.options)
        ? fo.options
            .map((o) =>
              typeof o === 'string'
                ? o.trim()
                : o && typeof o === 'object' && typeof (o as { name?: unknown }).name === 'string'
                  ? String((o as { name: string }).name).trim()
                  : '',
            )
            .filter(Boolean)
        : undefined;
      fields.push({
        name: fname,
        ...(typeof fo.nameZh === 'string' && fo.nameZh.trim() ? { nameZh: fo.nameZh.trim() } : {}),
        type,
        ...(options && options.length > 0 ? { options } : {}),
        ...(typeof fo.currencySymbol === 'string' && fo.currencySymbol.trim()
          ? { currencySymbol: fo.currencySymbol.trim() }
          : {}),
        ...(typeof fo.formulaExpression === 'string' && fo.formulaExpression.trim()
          ? { formulaExpression: fo.formulaExpression.trim() }
          : {}),
        ...(typeof fo.unit === 'string' && fo.unit.trim() ? { unit: fo.unit.trim() } : {}),
      });
    }

    const rawRecords = Array.isArray(ds.records) ? ds.records : [];
    const records = rawRecords
      .map(normalizeRecordMap)
      .filter((r): r is Record<string, unknown> => r !== null);

    if (!name || fields.length === 0) {
      return {
        valid: false,
        draft: null,
        errorSummary: '`newDatasheet` must include a non-empty `name` and at least one field.',
      };
    }

    return {
      valid: true,
      draft: {
        kind: 'new-datasheet',
        summary,
        records,
        newDatasheet: {
          name,
          nameZh,
          icon: typeof ds.icon === 'string' && ds.icon.trim() ? ds.icon.trim() : '📊',
          description:
            typeof ds.description === 'string' && ds.description.trim()
              ? ds.description.trim()
              : summary,
          fields,
          records,
        },
      },
      errorSummary: null,
    };
  }

  // Branch B: records[] for active datasheet
  const rawRecords = Array.isArray(obj.records)
    ? obj.records
    : Array.isArray(obj.rows)
      ? obj.rows
      : [];
  const records = rawRecords
    .map(normalizeRecordMap)
    .filter((r): r is Record<string, unknown> => r !== null);

  if (records.length === 0) {
    return {
      valid: false,
      draft: null,
      errorSummary:
        'AI response must contain a non-empty `records` array or a valid `newDatasheet` object.',
    };
  }

  return {
    valid: true,
    draft: {
      kind: 'records',
      summary,
      records,
    },
    errorSummary: null,
  };
}

export function materializeNewDatasheet(
  spec: ArchitectNewDatasheetSpec,
  nowIso = new Date().toISOString(),
): Datasheet {
  const fields: FieldDefinition[] = spec.fields.map((f, idx) => {
    const id = `fld-ai-${idx + 1}`;
    const options: SelectOption[] | undefined =
      f.type === 'SingleSelect' || f.type === 'MultiSelect'
        ? (f.options && f.options.length > 0 ? f.options : ['Todo', 'In Progress', 'Done']).map(
            (optName, oIdx) => ({
              id: `${id}-opt-${oIdx + 1}`,
              name: optName,
              color: pickSelectColor(oIdx),
            }),
          )
        : undefined;

    return {
      id,
      name: f.name,
      ...(f.nameZh ? { nameZh: f.nameZh } : {}),
      type: f.type,
      width: idx === 0 ? 230 : 124,
      ...(options ? { options } : {}),
      ...(f.type === 'Currency' ? { currencySymbol: f.currencySymbol ?? '$', precision: 0 } : {}),
      ...(f.type === 'Number' ? { precision: 0 } : {}),
      ...(f.type === 'Formula'
        ? { formulaExpression: f.formulaExpression ?? '0', ...(f.unit ? { unit: f.unit } : {}) }
        : {}),
    };
  });

  const kanbanField = fields.find((f) => f.type === 'SingleSelect');
  const dateFields = fields.filter((f) => f.type === 'Date');

  let sheet: Datasheet = {
    id: generateId('ds'),
    name: spec.name,
    nameZh: spec.nameZh,
    icon: spec.icon,
    description: spec.description,
    descriptionZh: spec.description,
    fields,
    records: [],
    ...(kanbanField ? { kanbanFieldId: kanbanField.id } : {}),
    ...(dateFields[0] ? { ganttStartFieldId: dateFields[0].id } : {}),
    ...(dateFields[1] ? { ganttEndFieldId: dateFields[1].id } : dateFields[0] ? { ganttEndFieldId: dateFields[0].id } : {}),
    summaryAggs: {
      ...(fields[0] ? { [fields[0].id]: 'count' } : {}),
    },
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  for (const row of spec.records) {
    sheet = addRecordToDatasheet(sheet, row, nowIso).datasheet;
  }

  return sheet;
}

export function applyArchitectDraftToWorkspace(
  workspace: WorkspaceState,
  draft: ArchitectDraft,
  targetDatasheetId: string,
  nowIso = new Date().toISOString(),
): { readonly workspace: WorkspaceState; readonly insertedCount: number; readonly activeDatasheetId: string } {
  if (draft.kind === 'new-datasheet' && draft.newDatasheet) {
    const newSheet = materializeNewDatasheet(draft.newDatasheet, nowIso);
    return {
      workspace: {
        ...workspace,
        activeDatasheetId: newSheet.id,
        datasheets: [...workspace.datasheets, newSheet],
      },
      insertedCount: newSheet.records.length,
      activeDatasheetId: newSheet.id,
    };
  }

  let insertedCount = 0;
  const nextSheets = workspace.datasheets.map((ds) => {
    if (ds.id !== targetDatasheetId) return ds;
    let updated = ds;
    for (const row of draft.records) {
      updated = addRecordToDatasheet(updated, row, nowIso).datasheet;
      insertedCount += 1;
    }
    return updated;
  });

  return {
    workspace: {
      ...workspace,
      datasheets: nextSheets,
    },
    insertedCount,
    activeDatasheetId: targetDatasheetId,
  };
}
