import {
  getNimiShell,
  requireNimiRuntime,
  waitForNimiShell,
  type NimiAppScope,
  type NimiRequireRuntimeOptions,
  type NimiRequireRuntimeResult,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type {
  NimiAppIntegrationProvider,
  NimiIntegrationProviderOperation,
} from '@nimiplatform/sdk/app';
import {
  addRecordToDatasheet,
  evaluateRecordFormulas,
  getRecordTitle,
  loadWorkspace,
  saveWorkspace,
} from '@/core/datasheet';
import type { Datasheet, DatasheetRecord, WorkspaceState } from '@/core/types';

export const APITABLE_DATASHEETS_INTEGRATION_ID = 'io.github.nimiplatform.apitable.datasheets.v1';
export const APITABLE_DATASHEETS_DISPLAY_NAME = 'APITable · Multidimensional Datasheets';
export const APITABLE_DATASHEETS_LIST_OP = 'datasheets.list';
export const APITABLE_DATASHEETS_ADD_RECORD_OP = 'datasheets.add_record';

export interface DatasheetsListInput {
  readonly datasheetId?: string;
  readonly query?: string;
  readonly includeRecords?: boolean;
  readonly limit?: number;
}

export interface DatasheetSummaryItem {
  readonly id: string;
  readonly name: string;
  readonly nameZh: string;
  readonly fieldCount: number;
  readonly recordCount: number;
  readonly fields: readonly {
    readonly id: string;
    readonly name: string;
    readonly type: string;
  }[];
  readonly records?: readonly {
    readonly id: string;
    readonly title: string;
    readonly cells: Readonly<Record<string, unknown>>;
  }[];
  readonly updatedAt: string;
}

export interface DatasheetsListOutput {
  readonly workspaceName: string;
  readonly totalDatasheets: number;
  readonly totalRecords: number;
  readonly datasheets: readonly DatasheetSummaryItem[];
}

export interface DatasheetsAddRecordInput {
  readonly datasheetId?: string;
  readonly cells: Readonly<Record<string, unknown>>;
}

export interface DatasheetsAddRecordOutput {
  readonly added: boolean;
  readonly datasheetId: string;
  readonly datasheetName: string;
  readonly record: {
    readonly id: string;
    readonly title: string;
    readonly cells: Readonly<Record<string, unknown>>;
    readonly updatedAt: string;
  };
  readonly totalRecordsInDatasheet: number;
}

export interface ApitableDatasheetsStoreBridge {
  readonly readWorkspace: () => WorkspaceState;
  readonly addRecord: (input: DatasheetsAddRecordInput) => {
    readonly datasheet: Datasheet;
    readonly record: DatasheetRecord;
    readonly workspace: WorkspaceState;
  };
}

const DATASHEETS_LIST_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    datasheetId: { type: 'string', maxLength: 64 },
    query: { type: 'string', maxLength: 160 },
    includeRecords: { type: 'boolean' },
    limit: { type: 'integer', minimum: 1, maximum: 100 },
  },
});

const DATASHEET_SUMMARY_SCHEMA = {
  type: 'object',
  properties: {
    id: { type: 'string' },
    name: { type: 'string' },
    nameZh: { type: 'string' },
    fieldCount: { type: 'integer' },
    recordCount: { type: 'integer' },
    fields: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          name: { type: 'string' },
          type: { type: 'string' },
        },
        required: ['id', 'name', 'type'],
      },
    },
    records: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          id: { type: 'string' },
          title: { type: 'string' },
          cells: { type: 'object' },
        },
        required: ['id', 'title', 'cells'],
      },
    },
    updatedAt: { type: 'string' },
  },
  required: ['id', 'name', 'nameZh', 'fieldCount', 'recordCount', 'fields', 'updatedAt'],
};

const DATASHEETS_LIST_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    workspaceName: { type: 'string' },
    totalDatasheets: { type: 'integer' },
    totalRecords: { type: 'integer' },
    datasheets: { type: 'array', items: DATASHEET_SUMMARY_SCHEMA },
  },
  required: ['workspaceName', 'totalDatasheets', 'totalRecords', 'datasheets'],
});

const DATASHEETS_ADD_RECORD_INPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    datasheetId: { type: 'string', maxLength: 64 },
    cells: { type: 'object' },
  },
  required: ['cells'],
});

const DATASHEETS_ADD_RECORD_OUTPUT_SCHEMA = JSON.stringify({
  type: 'object',
  additionalProperties: false,
  properties: {
    added: { type: 'boolean' },
    datasheetId: { type: 'string' },
    datasheetName: { type: 'string' },
    record: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
        cells: { type: 'object' },
        updatedAt: { type: 'string' },
      },
      required: ['id', 'title', 'cells', 'updatedAt'],
    },
    totalRecordsInDatasheet: { type: 'integer' },
  },
  required: ['added', 'datasheetId', 'datasheetName', 'record', 'totalRecordsInDatasheet'],
});

export const APITABLE_DATASHEETS_OPERATIONS: readonly NimiIntegrationProviderOperation[] =
  Object.freeze([
    {
      name: APITABLE_DATASHEETS_LIST_OP,
      displayName: 'List APITable datasheets and records',
      description:
        'List local APITable datasheets, typed field schemas, and optional record snapshots.',
      inputSchemaJson: DATASHEETS_LIST_INPUT_SCHEMA,
      outputSchemaJson: DATASHEETS_LIST_OUTPUT_SCHEMA,
      effect: 'read',
      supportsCancel: false,
      retryPolicy: 'none',
    },
    {
      name: APITABLE_DATASHEETS_ADD_RECORD_OP,
      displayName: 'Add a structured record to an APITable datasheet',
      description:
        'Insert and persist a new typed record into a local APITable datasheet by datasheetId or name.',
      inputSchemaJson: DATASHEETS_ADD_RECORD_INPUT_SCHEMA,
      outputSchemaJson: DATASHEETS_ADD_RECORD_OUTPUT_SCHEMA,
      effect: 'write',
      supportsCancel: false,
      retryPolicy: 'none',
    },
  ]);

function serializeRecordCells(
  datasheet: Datasheet,
  record: DatasheetRecord,
): Record<string, unknown> {
  const formulas = evaluateRecordFormulas(datasheet, record);
  const out: Record<string, unknown> = {};
  for (const field of datasheet.fields) {
    if (field.type === 'Formula') {
      out[field.name] = formulas[field.id]?.value ?? null;
    } else {
      out[field.name] = record.cells[field.id] ?? null;
    }
  }
  return out;
}

export function selectDatasheetsListSnapshot(
  workspace: WorkspaceState,
  input: DatasheetsListInput = {},
): DatasheetsListOutput {
  const idNeedle = input.datasheetId?.trim().toLowerCase() ?? '';
  const queryNeedle = input.query?.trim().toLowerCase() ?? '';
  const includeRecords = input.includeRecords !== false;
  const limit =
    typeof input.limit === 'number' && Number.isFinite(input.limit)
      ? Math.max(1, Math.min(100, Math.floor(input.limit)))
      : 50;

  const filtered = workspace.datasheets.filter((ds) => {
    if (idNeedle) {
      const matched =
        ds.id.toLowerCase() === idNeedle ||
        ds.name.toLowerCase() === idNeedle ||
        ds.nameZh.toLowerCase() === idNeedle;
      if (!matched) return false;
    }
    if (queryNeedle) {
      const hay = [
        ds.id,
        ds.name,
        ds.nameZh,
        ds.description,
        ...ds.fields.map((f) => f.name),
      ]
        .join(' ')
        .toLowerCase();
      if (!hay.includes(queryNeedle)) return false;
    }
    return true;
  });

  const totalRecords = workspace.datasheets.reduce((sum, ds) => sum + ds.records.length, 0);

  return {
    workspaceName: workspace.workspaceName,
    totalDatasheets: workspace.datasheets.length,
    totalRecords,
    datasheets: filtered.map((ds) => ({
      id: ds.id,
      name: ds.name,
      nameZh: ds.nameZh,
      fieldCount: ds.fields.length,
      recordCount: ds.records.length,
      fields: ds.fields.map((f) => ({ id: f.id, name: f.name, type: f.type })),
      ...(includeRecords
        ? {
            records: ds.records.slice(0, limit).map((rec) => ({
              id: rec.id,
              title: getRecordTitle(ds, rec),
              cells: serializeRecordCells(ds, rec),
            })),
          }
        : {}),
      updatedAt: ds.updatedAt,
    })),
  };
}

export function addRecordForIntegration(
  workspace: WorkspaceState,
  input: DatasheetsAddRecordInput,
): {
  readonly datasheet: Datasheet;
  readonly record: DatasheetRecord;
  readonly workspace: WorkspaceState;
} {
  const needle = input.datasheetId?.trim().toLowerCase() ?? '';
  const target =
    (needle
      ? workspace.datasheets.find(
          (ds) =>
            ds.id.toLowerCase() === needle ||
            ds.name.toLowerCase() === needle ||
            ds.nameZh.toLowerCase() === needle,
        )
      : undefined) ??
    workspace.datasheets.find((ds) => ds.id === workspace.activeDatasheetId) ??
    workspace.datasheets[0];

  if (!target) {
    throw new Error('APITABLE_DATASHEET_NOT_FOUND');
  }

  const { datasheet: updatedSheet, record } = addRecordToDatasheet(target, input.cells);
  const nextWorkspace: WorkspaceState = {
    ...workspace,
    datasheets: workspace.datasheets.map((ds) =>
      ds.id === updatedSheet.id ? updatedSheet : ds,
    ),
  };

  return { datasheet: updatedSheet, record, workspace: nextWorkspace };
}

export function createDefaultApitableDatasheetsStore(): ApitableDatasheetsStoreBridge {
  return {
    readWorkspace: () => loadWorkspace(),
    addRecord: (input) => {
      const current = loadWorkspace();
      const result = addRecordForIntegration(current, input);
      saveWorkspace(result.workspace);
      return result;
    },
  };
}

export function dispatchApitableDatasheetsOperation(
  store: ApitableDatasheetsStoreBridge,
  operation: string,
  inputJson: string,
): unknown {
  let parsed: unknown = {};
  if (inputJson && inputJson.trim()) {
    try {
      parsed = JSON.parse(inputJson);
    } catch {
      throw new Error('APITABLE_INVALID_INPUT');
    }
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('APITABLE_INVALID_INPUT');
  }
  const obj = parsed as Record<string, unknown>;

  if (operation === APITABLE_DATASHEETS_LIST_OP) {
    return selectDatasheetsListSnapshot(store.readWorkspace(), {
      datasheetId: typeof obj.datasheetId === 'string' ? obj.datasheetId : undefined,
      query: typeof obj.query === 'string' ? obj.query : undefined,
      includeRecords:
        typeof obj.includeRecords === 'boolean' ? obj.includeRecords : undefined,
      limit: typeof obj.limit === 'number' ? obj.limit : undefined,
    });
  }

  if (operation === APITABLE_DATASHEETS_ADD_RECORD_OP) {
    const rawCells = obj.cells;
    if (!rawCells || typeof rawCells !== 'object' || Array.isArray(rawCells)) {
      throw new Error('APITABLE_CELLS_REQUIRED');
    }
    const cellsObj = rawCells as Record<string, unknown>;
    if (Object.keys(cellsObj).length === 0) {
      throw new Error('APITABLE_CELLS_REQUIRED');
    }

    const res = store.addRecord({
      datasheetId: typeof obj.datasheetId === 'string' ? obj.datasheetId : undefined,
      cells: cellsObj,
    });

    const output: DatasheetsAddRecordOutput = {
      added: true,
      datasheetId: res.datasheet.id,
      datasheetName: res.datasheet.name,
      record: {
        id: res.record.id,
        title: getRecordTitle(res.datasheet, res.record),
        cells: serializeRecordCells(res.datasheet, res.record),
        updatedAt: res.record.updatedAt,
      },
      totalRecordsInDatasheet: res.datasheet.records.length,
    };
    return output;
  }

  throw new Error('APITABLE_UNSUPPORTED_OPERATION');
}

export async function serveApitableDatasheetsIntegrationScope(
  provider: NimiAppIntegrationProvider,
  store: ApitableDatasheetsStoreBridge,
  signal: AbortSignal,
): Promise<void> {
  const target = await provider.registerProvider({
    integrationId: APITABLE_DATASHEETS_INTEGRATION_ID,
    displayName: APITABLE_DATASHEETS_DISPLAY_NAME,
    skill:
      'List multidimensional APITable datasheets, schemas, and records, and insert new structured records into local datasheets.',
    operations: [...APITABLE_DATASHEETS_OPERATIONS],
  });

  try {
    while (!signal.aborted) {
      let batch;
      try {
        batch = await provider.pollProvider({ waitMs: 25000 });
      } catch {
        if (signal.aborted) break;
        await new Promise((resolve) => setTimeout(resolve, 1500));
        continue;
      }

      for (const call of batch.calls) {
        if (signal.aborted) return;
        let resultJson = '';
        let errorCode = '';
        try {
          if (call.targetRef !== target.targetRef) {
            throw new Error('APITABLE_TARGET_MISMATCH');
          }
          const payload = dispatchApitableDatasheetsOperation(
            store,
            call.operation,
            call.inputJson,
          );
          resultJson = JSON.stringify(payload);
        } catch (cause) {
          resultJson = '';
          errorCode =
            cause instanceof Error && /^APITABLE_[A-Z_]+$/.test(cause.message)
              ? cause.message
              : 'APITABLE_OPERATION_FAILED';
        }
        if (!signal.aborted) {
          await provider
            .completeProvider({
              callId: call.callId,
              resultJson,
              errorCode,
            })
            .catch(() => undefined);
        }
      }
    }
  } finally {
    await provider
      .unregisterProvider({ targetRef: target.targetRef })
      .catch(() => undefined);
  }
}

/**
 * Resolves the integration provider directly from `scope.client.integration`
 * without importing runtime code from `@nimiplatform/sdk/app`.
 */
export function resolveIntegrationProviderFromScope(
  scope: NimiAppScope,
): NimiAppIntegrationProvider | null {
  const candidate = (
    scope.client as { integration?: Partial<NimiAppIntegrationProvider> }
  ).integration;
  if (
    candidate &&
    typeof candidate.registerProvider === 'function' &&
    typeof candidate.unregisterProvider === 'function' &&
    typeof candidate.pollProvider === 'function' &&
    typeof candidate.completeProvider === 'function'
  ) {
    return candidate as NimiAppIntegrationProvider;
  }
  return null;
}

/**
 * On-demand runtime helper for integration operations.
 * Intentionally omits `action` when calling `requireNimiRuntime` per Nimi integration contract.
 */
export async function requestApitableIntegrationRuntime(
  options: {
    readonly feature?: string;
    readonly silent?: boolean;
    readonly signal?: AbortSignal;
    readonly requireRuntimeFn?: (
      opts?: NimiRequireRuntimeOptions,
    ) => Promise<NimiRequireRuntimeResult>;
  } = {},
): Promise<NimiRequireRuntimeResult> {
  const requireFn = options.requireRuntimeFn ?? requireNimiRuntime;
  return requireFn({
    feature: options.feature ?? 'APITable Datasheets Integration',
    ...(options.silent !== undefined ? { silent: options.silent } : {}),
    ...(options.signal ? { signal: options.signal } : {}),
  });
}

/**
 * Passively attaches to `<nimi-shell>` and serves `io.github.nimiplatform.apitable.datasheets.v1`
 * whenever a connected Runtime scope exposes `scope.client.integration`.
 */
export function attachApitableDatasheetsIntegrationProvider(
  options: {
    readonly shell?: NimiShellElement | null;
    readonly store?: ApitableDatasheetsStoreBridge;
  } = {},
): () => void {
  const store = options.store ?? createDefaultApitableDatasheetsStore();

  let disposed = false;
  let activeController: AbortController | null = null;
  let activeScopeRef: NimiAppScope | null = null;
  let boundShell: NimiShellElement | null = null;

  const stopCurrent = (): void => {
    activeController?.abort();
    activeController = null;
    activeScopeRef = null;
  };

  const startForScope = (scope: NimiAppScope | null | undefined): void => {
    if (disposed) return;
    if (!scope || scope.signal.aborted) {
      stopCurrent();
      return;
    }
    if (activeScopeRef === scope) return;
    stopCurrent();

    const provider = resolveIntegrationProviderFromScope(scope);
    if (!provider) return;

    const controller = new AbortController();
    activeController = controller;
    activeScopeRef = scope;

    const onScopeAbort = () => controller.abort();
    scope.signal.addEventListener('abort', onScopeAbort, { once: true });

    void serveApitableDatasheetsIntegrationScope(provider, store, controller.signal)
      .catch(() => undefined)
      .finally(() => {
        scope.signal.removeEventListener('abort', onScopeAbort);
        if (activeController === controller) {
          activeController = null;
          activeScopeRef = null;
        }
      });
  };

  const onScopeChange = (event: Event): void => {
    const detail = (event as CustomEvent<{ scope?: NimiAppScope | null }>).detail;
    startForScope(detail?.scope ?? null);
  };

  const onDisconnected = (): void => {
    stopCurrent();
  };

  const onRevoked = (): void => {
    stopCurrent();
  };

  const bind = (shell: NimiShellElement): void => {
    if (disposed || boundShell === shell) return;
    boundShell = shell;
    shell.addEventListener('nimi:scope-change', onScopeChange);
    shell.addEventListener('nimi:disconnected', onDisconnected);
    shell.addEventListener('nimi:revoked', onRevoked);
    startForScope(shell.scope);
  };

  const immediate = options.shell ?? getNimiShell();
  if (immediate) {
    bind(immediate);
  } else if (typeof document !== 'undefined') {
    void waitForNimiShell({ timeoutMs: 15_000 })
      .then((shell) => bind(shell))
      .catch(() => undefined);
  }

  return () => {
    disposed = true;
    stopCurrent();
    if (boundShell) {
      boundShell.removeEventListener('nimi:scope-change', onScopeChange);
      boundShell.removeEventListener('nimi:disconnected', onDisconnected);
      boundShell.removeEventListener('nimi:revoked', onRevoked);
      boundShell = null;
    }
  };
}
