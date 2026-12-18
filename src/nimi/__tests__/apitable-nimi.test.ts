import { describe, expect, it, vi } from 'vitest';
import {
  NIMI_CONNECTION_REQUIRED_REASON_CODE,
  type NimiAppScope,
  type NimiRequireRuntimeOptions,
  type NimiShellElement,
} from '@nimiplatform/app-shell';
import type { NimiAppIntegrationProvider } from '@nimiplatform/sdk/app';
import { createSeedWorkspace } from '@/core/seed';
import {
  applyArchitectDraftToWorkspace,
  buildGenerateRecordsMessages,
  buildNewDatasheetMessages,
  extractFencedJson,
  parseArchitectResponse,
} from '@/nimi/architect';
import {
  addRecordForIntegration,
  APITABLE_DATASHEETS_ADD_RECORD_OP,
  APITABLE_DATASHEETS_INTEGRATION_ID,
  APITABLE_DATASHEETS_LIST_OP,
  APITABLE_DATASHEETS_OPERATIONS,
  dispatchApitableDatasheetsOperation,
  requestApitableIntegrationRuntime,
  resolveIntegrationProviderFromScope,
  serveApitableDatasheetsIntegrationScope,
} from '@/nimi/datasheets-provider';
import {
  APITABLE_AI_MAX_TOKENS,
  attachPassiveNimiLifecycle,
  SLOT_SCHEMA_ARCHITECT,
  streamSchemaArchitectTurn,
} from '@/nimi/runtime';

describe('APITable AI Datasheet Architect Prompting, Streaming & JSON Parser', () => {
  it('uses slot schema_architect with maxTokens=2400 and grounds messages in datasheet schema', () => {
    expect(SLOT_SCHEMA_ARCHITECT).toBe('schema_architect');
    expect(APITABLE_AI_MAX_TOKENS).toBe(2400);

    const ws = createSeedWorkspace();
    const roadmap = ws.datasheets[0]!;
    const msgs = buildGenerateRecordsMessages(
      'Generate 4 Q3 launch milestones for Product Roadmap',
      roadmap,
      'en',
    );
    expect(msgs).toHaveLength(2);
    expect(msgs[0]?.role).toBe('system');
    expect(msgs[1]?.text).toContain('Product Roadmap');
    expect(msgs[1]?.text).toContain('Priority');
    expect(msgs[1]?.text).not.toContain('"type": "Formula"');

    const newSheetMsgs = buildNewDatasheetMessages('Design an OKR tracker datasheet', 'zh');
    expect(newSheetMsgs).toHaveLength(2);
    expect(newSheetMsgs[1]?.text).toContain('OKR');
  });

  it('parses fenced JSON for records[] and newDatasheet, repairs literal newlines, and rejects invalid payloads', () => {
    const ws = createSeedWorkspace();

    const recordsRaw = [
      'Sure! Here are 2 Q3 launch milestones:',
      '```json',
      JSON.stringify({
        summary: 'Added 2 Q3 milestones for Product Roadmap.',
        records: [
          {
            Milestone: 'Q3 Offline Sync Engine',
            Stage: 'In Progress',
            Priority: 'P0',
            Owner: 'Alice',
            Done: 6,
            Total: 12,
            Budget: 25000,
            Impact: 5,
            Start: '2026-07-05',
            End: '2026-07-24',
            Modules: ['Grid Engine', 'NewTag'],
            Verified: false,
          },
          {
            Milestone: 'Q3 Mobile Responsive Toolbar',
            Stage: 'Backlog',
            Priority: 'P1',
            Owner: 'Bob',
            Done: 0,
            Total: 8,
            Budget: 14000,
            Impact: 4,
            Start: '2026-07-15',
            End: '2026-08-01',
          },
        ],
      }),
      '```',
    ].join('\n');

    expect(extractFencedJson(recordsRaw)).toContain('Q3 Offline Sync Engine');
    const parsedRecords = parseArchitectResponse(recordsRaw);
    expect(parsedRecords.valid).toBe(true);
    expect(parsedRecords.draft?.kind).toBe('records');
    expect(parsedRecords.draft?.records).toHaveLength(2);

    const appliedRecords = applyArchitectDraftToWorkspace(ws, parsedRecords.draft!, 'ds-roadmap');
    expect(appliedRecords.insertedCount).toBe(2);
    expect(appliedRecords.workspace.datasheets[0]?.records).toHaveLength(9);
    // Auto-created 'NewTag' MultiSelect option cleanly
    const tagsField = appliedRecords.workspace.datasheets[0]?.fields.find((f) => f.id === 'f-tags');
    expect(tagsField?.options?.some((o) => o.name === 'NewTag')).toBe(true);

    // newDatasheet branch
    const sheetRaw = JSON.stringify({
      summary: 'Created Enterprise CRM datasheet.',
      newDatasheet: {
        name: 'Enterprise CRM',
        nameZh: '企业销售线索',
        icon: '💼',
        description: 'Pipeline deals and weighted forecasts.',
        fields: [
          { name: 'Deal', nameZh: '商机', type: 'Text' },
          { name: 'Stage', nameZh: '阶段', type: 'SingleSelect', options: ['Lead', 'Closed Won'] },
          { name: 'Amount', nameZh: '金额', type: 'Currency', currencySymbol: '$' },
          { name: 'Prob', nameZh: '概率', type: 'Number' },
          { name: 'Weighted', nameZh: '加权额', type: 'Formula', formulaExpression: 'ROUND({Amount} * {Prob} / 100, 0)' },
        ],
        records: [{ Deal: 'Acme Corp', Stage: 'Lead', Amount: 50000, Prob: 60 }],
      },
    });
    const parsedSheet = parseArchitectResponse(sheetRaw);
    expect(parsedSheet.valid).toBe(true);
    expect(parsedSheet.draft?.kind).toBe('new-datasheet');

    const appliedSheet = applyArchitectDraftToWorkspace(ws, parsedSheet.draft!, 'ds-roadmap');
    expect(appliedSheet.workspace.datasheets).toHaveLength(4);
    expect(appliedSheet.workspace.activeDatasheetId).toBe(appliedSheet.activeDatasheetId);
    expect(appliedSheet.insertedCount).toBe(1);

    // Literal newline inside JSON string recovers cleanly
    const literalNewline =
      '```json\n{"summary":"Recovered","records":[{"Milestone":"Line 1\nLine 2"}]}\n```';
    expect(parseArchitectResponse(literalNewline).valid).toBe(true);

    // Invalid payloads fail closed
    expect(parseArchitectResponse('not json at all').valid).toBe(false);
    expect(parseArchitectResponse('{"summary":"empty","records":[]}').valid).toBe(false);
  });

  it('invokes requireNimiRuntime with schema_architect slot and streams maxTokens=2400', async () => {
    const streamTurn = vi.fn(async () => {
      async function* gen() {
        yield { type: 'delta', text: '{"summary":"OK",', sequence: '1', itemIndex: 0 };
        yield { type: 'delta', text: '"records":[{"Milestone":"M1"}]}', sequence: '2', itemIndex: 0 };
        yield { type: 'completed', sequence: '3' };
      }
      return Object.assign(gen(), { cancel: vi.fn(async () => {}) });
    });

    const controller = new AbortController();
    const requireMock = vi.fn(async () => ({
      ok: true as const,
      scope: {
        signal: controller.signal,
        client: { ai: { text: { streamTurn } } },
      } as unknown as NimiAppScope,
    }));

    const res = await streamSchemaArchitectTurn({
      feature: 'AI Datasheet Architect',
      messages: [{ role: 'user', text: 'Generate milestones' }],
      requireRuntimeFn: requireMock,
    });

    expect(requireMock).toHaveBeenCalledWith({
      feature: 'AI Datasheet Architect',
      slotId: SLOT_SCHEMA_ARCHITECT,
    });
    expect(streamTurn).toHaveBeenCalledWith(
      expect.objectContaining({
        selection: { slotId: SLOT_SCHEMA_ARCHITECT },
        maxTokens: 2400,
      }),
    );
    expect(res.status).toBe('completed');
  });
});

describe('APITable Cross-App Integration Provider (io.github.nimiplatform.apitable.datasheets.v1)', () => {
  it('declares strict retryPolicy=none and supportsCancel=false operations for datasheets.list and datasheets.add_record', () => {
    expect(APITABLE_DATASHEETS_INTEGRATION_ID).toBe('io.github.nimiplatform.apitable.datasheets.v1');
    expect(APITABLE_DATASHEETS_OPERATIONS.map((o) => o.name)).toEqual([
      APITABLE_DATASHEETS_LIST_OP,
      APITABLE_DATASHEETS_ADD_RECORD_OP,
    ]);
    for (const op of APITABLE_DATASHEETS_OPERATIONS) {
      expect(op.retryPolicy).toBe('none');
      expect(op.supportsCancel).toBe(false);
    }
  });

  it('omits `action` when calling requireNimiRuntime for integration and resolves scope.client.integration directly', async () => {
    const received: NimiRequireRuntimeOptions[] = [];
    const requireMock = vi.fn(async (opts?: NimiRequireRuntimeOptions) => {
      if (opts) received.push(opts);
      return {
        ok: false as const,
        reason: 'disconnected' as const,
        reasonCode: NIMI_CONNECTION_REQUIRED_REASON_CODE,
        prompted: false,
      };
    });

    await requestApitableIntegrationRuntime({
      feature: 'APITable Datasheets Integration',
      silent: true,
      requireRuntimeFn: requireMock,
    });

    expect(received).toHaveLength(1);
    expect(received[0]).not.toHaveProperty('action');
    expect(received[0]?.feature).toBe('APITable Datasheets Integration');

    const integrationMock: NimiAppIntegrationProvider = {
      registerProvider: vi.fn(),
      unregisterProvider: vi.fn(),
      pollProvider: vi.fn(),
      completeProvider: vi.fn(),
    };
    const scope = {
      signal: new AbortController().signal,
      client: { integration: integrationMock },
    } as unknown as NimiAppScope;

    expect(resolveIntegrationProviderFromScope(scope)).toBe(integrationMock);
    expect(
      resolveIntegrationProviderFromScope({
        signal: new AbortController().signal,
        client: {},
      } as unknown as NimiAppScope),
    ).toBeNull();
  });

  it('dispatches datasheets.list and datasheets.add_record and completes full poll/complete/unregister lifecycle', async () => {
    let state = createSeedWorkspace();
    const store = {
      readWorkspace: () => state,
      addRecord: (input: { readonly datasheetId?: string; readonly cells: Readonly<Record<string, unknown>> }) => {
        const res = addRecordForIntegration(state, input);
        state = res.workspace;
        return res;
      },
    };

    const listOut = dispatchApitableDatasheetsOperation(
      store,
      APITABLE_DATASHEETS_LIST_OP,
      JSON.stringify({ datasheetId: 'ds-roadmap', limit: 3 }),
    ) as { totalDatasheets: number; datasheets: { id: string; records: unknown[] }[] };

    expect(listOut.totalDatasheets).toBe(3);
    expect(listOut.datasheets).toHaveLength(1);
    expect(listOut.datasheets[0]?.records).toHaveLength(3);

    const addOut = dispatchApitableDatasheetsOperation(
      store,
      APITABLE_DATASHEETS_ADD_RECORD_OP,
      JSON.stringify({
        datasheetId: 'Product Roadmap',
        cells: {
          Milestone: 'Integration API Milestone',
          Stage: 'In Progress',
          Priority: 'P0',
          Done: 4,
          Total: 8,
        },
      }),
    ) as { added: boolean; totalRecordsInDatasheet: number; record: { title: string; cells: Record<string, unknown> } };

    expect(addOut.added).toBe(true);
    expect(addOut.totalRecordsInDatasheet).toBe(8);
    expect(addOut.record.title).toBe('Integration API Milestone');
    expect(addOut.record.cells.Progress).toBe(50);

    // Invalid inputs throw deterministic APITABLE_* error codes
    expect(() =>
      dispatchApitableDatasheetsOperation(store, APITABLE_DATASHEETS_ADD_RECORD_OP, '{}'),
    ).toThrow('APITABLE_CELLS_REQUIRED');
    expect(() =>
      dispatchApitableDatasheetsOperation(store, 'unknown.op', '{}'),
    ).toThrow('APITABLE_UNSUPPORTED_OPERATION');

    // Full serve loop test
    const controller = new AbortController();
    let pollCount = 0;
    const completed: { callId: string; resultJson: string; errorCode: string }[] = [];
    const provider = {
      registerProvider: vi.fn(async () => ({
        targetRef: 'target-apitable-1',
        kind: 1,
        displayName: 'APITable',
        integrationId: APITABLE_DATASHEETS_INTEGRATION_ID,
        accountLabel: 'local',
        operations: [],
        permittedOperations: [],
        available: true,
        skill: '',
      })),
      unregisterProvider: vi.fn(async () => ({ unregistered: true })),
      pollProvider: vi.fn(async () => {
        pollCount += 1;
        if (pollCount === 1) {
          return {
            calls: [
              {
                callId: 'call-1',
                targetRef: 'target-apitable-1',
                operation: APITABLE_DATASHEETS_LIST_OP,
                inputJson: JSON.stringify({ includeRecords: false }),
              },
            ],
            canceledCallIds: [],
          };
        }
        controller.abort();
        return { calls: [], canceledCallIds: [] };
      }),
      completeProvider: vi.fn(async (req: { callId: string; resultJson: string; errorCode: string }) => {
        completed.push(req);
        return { accepted: true };
      }),
    } as unknown as NimiAppIntegrationProvider;

    await serveApitableDatasheetsIntegrationScope(provider, store, controller.signal);

    expect(provider.registerProvider).toHaveBeenCalledWith(
      expect.objectContaining({
        integrationId: APITABLE_DATASHEETS_INTEGRATION_ID,
      }),
    );
    expect(completed).toHaveLength(1);
    expect(completed[0]?.errorCode).toBe('');
    expect(JSON.parse(completed[0]!.resultJson).totalDatasheets).toBe(3);
    expect(provider.unregisterProvider).toHaveBeenCalledWith({ targetRef: 'target-apitable-1' });
  });

  it('retains local state on transient disconnect (nimi:scope-change with scope: null, retained: true)', () => {
    const shell = document.createElement('nimi-shell') as unknown as NimiShellElement;
    const onAbort = vi.fn();
    const onTransient = vi.fn();
    const onCleared = vi.fn();

    const detach = attachPassiveNimiLifecycle(
      {
        onAbortInFlightWork: onAbort,
        onTransientDisconnect: onTransient,
        onAccountSessionCleared: onCleared,
      },
      { shell },
    );

    shell.dispatchEvent(
      new CustomEvent('nimi:scope-change', {
        detail: { scope: null, retained: true, reason: 'transient-disconnect' },
      }),
    );

    expect(onAbort).toHaveBeenCalledTimes(1);
    expect(onTransient).toHaveBeenCalledTimes(1);
    expect(onCleared).not.toHaveBeenCalled();

    detach();
  });
});
