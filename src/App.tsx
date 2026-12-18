import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  addFieldToDatasheet,
  addRecordToDatasheet,
  deleteRecordFromDatasheet,
  duplicateRecordInDatasheet,
  generateId,
  loadWorkspace,
  nudgeRecordSchedule,
  queryDatasheetRecords,
  resetWorkspace,
  saveWorkspace,
  transitionKanbanRecordStage,
  updateDatasheetCell,
} from '@/core/datasheet';
import { UI_COPY } from '@/core/i18n';
import type {
  Datasheet,
  FieldType,
  FilterRule,
  SortRule,
  SummaryAggType,
  ThemePreference,
  ViewType,
  WorkspaceState,
} from '@/core/types';
import { applyArchitectDraftToWorkspace, type ArchitectDraft } from '@/nimi/architect';
import {
  addRecordForIntegration,
  attachApitableDatasheetsIntegrationProvider,
} from '@/nimi/datasheets-provider';
import {
  attachPassiveNimiLifecycle,
  type RequireRuntimeFn,
} from '@/nimi/runtime';
import { AddFieldModal } from './components/AddFieldModal';
import { AiArchitectDrawer } from './components/AiArchitectDrawer';
import { DatasheetSidebar } from './components/DatasheetSidebar';
import { GalleryView } from './components/GalleryView';
import { GanttView } from './components/GanttView';
import { GridView } from './components/GridView';
import { KanbanView } from './components/KanbanView';
import { PortabilityModal } from './components/PortabilityModal';
import { RecordDetailModal } from './components/RecordDetailModal';
import { TopToolbar } from './components/TopToolbar';

export interface AppProps {
  readonly requireRuntimeFn?: RequireRuntimeFn;
}

function resolveSystemDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function App({ requireRuntimeFn }: AppProps = {}) {
  const [workspace, setWorkspace] = useState<WorkspaceState>(() => loadWorkspace());
  const [systemDark, setSystemDark] = useState<boolean>(() => resolveSystemDark());

  // View-local query controls
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<FilterRule | null>(null);
  const [sort, setSort] = useState<SortRule | null>(null);
  const [groupFieldId, setGroupFieldId] = useState<string | null>(null);

  // Modals & Drawers
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [addFieldOpen, setAddFieldOpen] = useState(false);
  const [portabilityOpen, setPortabilityOpen] = useState(false);
  const [inspectedRecordId, setInspectedRecordId] = useState<string | null>(null);

  const workspaceRef = useRef<WorkspaceState>(workspace);
  workspaceRef.current = workspace;

  const aiAbortHandlersRef = useRef<Set<() => void>>(new Set());

  const registerAiAbortHandler = useCallback((abort: () => void) => {
    aiAbortHandlersRef.current.add(abort);
    return () => {
      aiAbortHandlersRef.current.delete(abort);
    };
  }, []);

  // Persist workspace to localStorage
  useEffect(() => {
    saveWorkspace(workspace);
  }, [workspace]);

  // Sync system dark-mode media query (`surface_tone: auto`)
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  const isDark =
    workspace.theme === 'dark' || (workspace.theme === 'auto' && systemDark);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = isDark ? 'dark' : 'light';
    }
  }, [isDark]);

  // Passive Nimi lifecycle: retain ALL local datasheets/records/views on transient disconnect
  useEffect(() => {
    const detachLifecycle = attachPassiveNimiLifecycle({
      onAbortInFlightWork: () => {
        for (const fn of aiAbortHandlersRef.current) {
          fn();
        }
      },
      onTransientDisconnect: () => {
        // Local datasheets, records, and views remain 100% intact.
      },
    });

    const detachProvider = attachApitableDatasheetsIntegrationProvider({
      store: {
        readWorkspace: () => workspaceRef.current,
        addRecord: (input) => {
          const result = addRecordForIntegration(workspaceRef.current, input);
          workspaceRef.current = result.workspace;
          saveWorkspace(result.workspace);
          setWorkspace(result.workspace);
          return result;
        },
      },
    });

    return () => {
      detachLifecycle();
      detachProvider();
    };
  }, []);

  const activeDatasheet = useMemo<Datasheet>(() => {
    return (
      workspace.datasheets.find((ds) => ds.id === workspace.activeDatasheetId) ??
      workspace.datasheets[0]!
    );
  }, [workspace.datasheets, workspace.activeDatasheetId]);

  const copy = UI_COPY[workspace.locale];

  const visibleRecords = useMemo(
    () =>
      queryDatasheetRecords(activeDatasheet, workspace.datasheets, {
        search,
        filter,
        sort,
      }),
    [activeDatasheet, workspace.datasheets, search, filter, sort],
  );

  const inspectedRecord = useMemo(
    () =>
      inspectedRecordId
        ? activeDatasheet.records.find((r) => r.id === inspectedRecordId) ?? null
        : null,
    [activeDatasheet.records, inspectedRecordId],
  );

  const updateActiveDatasheet = useCallback((updater: (ds: Datasheet) => Datasheet) => {
    setWorkspace((prev) => ({
      ...prev,
      datasheets: prev.datasheets.map((ds) =>
        ds.id === prev.activeDatasheetId ? updater(ds) : ds,
      ),
    }));
  }, []);

  const handleSelectDatasheet = (id: string) => {
    setSearch('');
    setFilter(null);
    setSort(null);
    setGroupFieldId(null);
    setInspectedRecordId(null);
    setWorkspace((prev) => ({ ...prev, activeDatasheetId: id }));
  };

  const handleCreateDatasheet = () => {
    const now = new Date().toISOString();
    const num = workspace.datasheets.length + 1;
    const newSheet: Datasheet = {
      id: generateId('ds'),
      name: `Untitled Datasheet ${num}`,
      nameZh: `未命名数据表 ${num}`,
      icon: '📋',
      description: 'Custom local multidimensional datasheet.',
      descriptionZh: '自定义本地多维数据表。',
      kanbanFieldId: 'fld-status',
      ganttStartFieldId: 'fld-start',
      ganttEndFieldId: 'fld-end',
      summaryAggs: { 'fld-title': 'count', 'fld-points': 'sum' },
      createdAt: now,
      updatedAt: now,
      fields: [
        { id: 'fld-title', name: 'Name', nameZh: '名称', type: 'Text', width: 220 },
        {
          id: 'fld-status',
          name: 'Status',
          nameZh: '状态',
          type: 'SingleSelect',
          width: 120,
          options: [
            { id: 'st-todo', name: 'Todo', nameZh: '待处理', color: 'slate' },
            { id: 'st-doing', name: 'In Progress', nameZh: '进行中', color: 'violet' },
            { id: 'st-done', name: 'Done', nameZh: '已完成', color: 'emerald' },
          ],
        },
        { id: 'fld-points', name: 'Points', nameZh: '分值', type: 'Number', width: 96, precision: 0 },
        { id: 'fld-rating', name: 'Priority', nameZh: '星级', type: 'Rating', width: 112 },
        { id: 'fld-start', name: 'Start', nameZh: '开始日期', type: 'Date', width: 120 },
        { id: 'fld-end', name: 'End', nameZh: '结束日期', type: 'Date', width: 120 },
        { id: 'fld-done', name: 'Done', nameZh: '完成', type: 'Checkbox', width: 82 },
      ],
      records: [
        {
          id: generateId('rec'),
          createdAt: now,
          updatedAt: now,
          cells: {
            'fld-title': workspace.locale === 'zh' ? '第一条示例记录' : 'First Starter Record',
            'fld-status': 'st-todo',
            'fld-points': 5,
            'fld-rating': 4,
            'fld-start': '2026-07-01',
            'fld-end': '2026-07-10',
            'fld-done': false,
          },
        },
      ],
    };

    setWorkspace((prev) => ({
      ...prev,
      activeDatasheetId: newSheet.id,
      datasheets: [...prev.datasheets, newSheet],
    }));
  };

  const handleChangeView = (view: ViewType) => {
    setWorkspace((prev) => ({ ...prev, activeView: view }));
  };

  const handleToggleLocale = () => {
    setWorkspace((prev) => ({ ...prev, locale: prev.locale === 'zh' ? 'en' : 'zh' }));
  };

  const handleCycleTheme = () => {
    const order: readonly ThemePreference[] = ['auto', 'light', 'dark'];
    setWorkspace((prev) => {
      const idx = order.indexOf(prev.theme);
      return { ...prev, theme: order[(idx + 1) % order.length]! };
    });
  };

  const handleAddRecord = () => {
    const primary = activeDatasheet.fields.find((f) => f.type === 'Text');
    const titleValue =
      workspace.locale === 'zh'
        ? `新记录 #${activeDatasheet.records.length + 1}`
        : `New Record #${activeDatasheet.records.length + 1}`;
    updateActiveDatasheet((ds) =>
      addRecordToDatasheet(ds, primary ? { [primary.id]: titleValue } : {}).datasheet,
    );
  };

  const handleAddRecordInStage = (stageFieldId: string, optionId: string) => {
    const primary = activeDatasheet.fields.find((f) => f.type === 'Text');
    const titleValue =
      workspace.locale === 'zh'
        ? `新卡片 #${activeDatasheet.records.length + 1}`
        : `New Card #${activeDatasheet.records.length + 1}`;
    updateActiveDatasheet((ds) =>
      addRecordToDatasheet(ds, {
        ...(primary ? { [primary.id]: titleValue } : {}),
        [stageFieldId]: optionId,
      }).datasheet,
    );
  };

  const handleUpdateCell = (recordId: string, fieldId: string, value: unknown) => {
    updateActiveDatasheet((ds) => updateDatasheetCell(ds, recordId, fieldId, value));
  };

  const handleDeleteRecord = (recordId: string) => {
    updateActiveDatasheet((ds) => deleteRecordFromDatasheet(ds, recordId));
  };

  const handleDuplicateRecord = (recordId: string) => {
    updateActiveDatasheet((ds) => duplicateRecordInDatasheet(ds, recordId));
  };

  const handleTransitionStage = (
    recordId: string,
    stageFieldId: string,
    target: { readonly optionId?: string; readonly step?: -1 | 1 },
  ) => {
    updateActiveDatasheet((ds) =>
      transitionKanbanRecordStage(ds, recordId, stageFieldId, target),
    );
  };

  const handleNudgeSchedule = (
    recordId: string,
    delta: { readonly shiftDays?: number; readonly extendEndDays?: number },
  ) => {
    updateActiveDatasheet((ds) => nudgeRecordSchedule(ds, recordId, delta));
  };

  const handleChangeSummaryAgg = (fieldId: string, agg: SummaryAggType) => {
    updateActiveDatasheet((ds) => ({
      ...ds,
      summaryAggs: { ...ds.summaryAggs, [fieldId]: agg },
    }));
  };

  const handleCreateField = (spec: {
    readonly name: string;
    readonly nameZh?: string;
    readonly type: FieldType;
    readonly options?: readonly string[];
    readonly currencySymbol?: string;
    readonly formulaExpression?: string;
    readonly targetDatasheetId?: string;
  }) => {
    updateActiveDatasheet((ds) => addFieldToDatasheet(ds, spec).datasheet);
  };

  const handleJumpToLinkedRecord = (targetDatasheetId: string, recordId: string) => {
    setSearch('');
    setFilter(null);
    setSort(null);
    setGroupFieldId(null);
    setWorkspace((prev) => ({ ...prev, activeDatasheetId: targetDatasheetId }));
    setInspectedRecordId(recordId);
  };

  const handleApplyAiDraft = (draft: ArchitectDraft) => {
    setWorkspace((prev) => {
      const applied = applyArchitectDraftToWorkspace(prev, draft, prev.activeDatasheetId);
      return applied.workspace;
    });
    setAiDrawerOpen(false);
  };

  const handleResetDemo = () => {
    setSearch('');
    setFilter(null);
    setSort(null);
    setGroupFieldId(null);
    setInspectedRecordId(null);
    setWorkspace(resetWorkspace());
  };

  return (
    <div
      className="h-full w-full flex overflow-hidden"
      style={{ backgroundColor: 'var(--api-bg)', color: 'var(--api-text)' }}
    >
      {/* Left Datasheet Navigation Sidebar */}
      <DatasheetSidebar
        datasheets={workspace.datasheets}
        activeDatasheetId={activeDatasheet.id}
        locale={workspace.locale}
        copy={copy}
        onSelectDatasheet={handleSelectDatasheet}
        onCreateDatasheet={handleCreateDatasheet}
        onOpenPortability={() => setPortabilityOpen(true)}
        onResetDemo={handleResetDemo}
      />

      {/* Main Multidimensional Workspace */}
      <main className="flex-1 min-w-0 h-full flex flex-col overflow-hidden">
        <TopToolbar
          datasheet={activeDatasheet}
          visibleCount={visibleRecords.length}
          totalCount={activeDatasheet.records.length}
          activeView={workspace.activeView}
          locale={workspace.locale}
          theme={workspace.theme}
          copy={copy}
          search={search}
          filter={filter}
          sort={sort}
          groupFieldId={groupFieldId}
          onChangeView={handleChangeView}
          onChangeSearch={setSearch}
          onChangeFilter={setFilter}
          onChangeSort={setSort}
          onChangeGroupField={setGroupFieldId}
          onAddRecord={handleAddRecord}
          onOpenAddField={() => setAddFieldOpen(true)}
          onToggleLocale={handleToggleLocale}
          onCycleTheme={handleCycleTheme}
          onOpenAiDrawer={() => setAiDrawerOpen(true)}
        />

        <div className="flex-1 min-h-0 overflow-hidden">
          {workspace.activeView === 'grid' && (
            <GridView
              datasheet={activeDatasheet}
              allDatasheets={workspace.datasheets}
              records={visibleRecords}
              groupFieldId={groupFieldId}
              locale={workspace.locale}
              isDark={isDark}
              copy={copy}
              onUpdateCell={handleUpdateCell}
              onAddRecord={handleAddRecord}
              onDeleteRecord={handleDeleteRecord}
              onInspectRecord={setInspectedRecordId}
              onChangeSummaryAgg={handleChangeSummaryAgg}
              onJumpToLinkedRecord={handleJumpToLinkedRecord}
            />
          )}

          {workspace.activeView === 'kanban' && (
            <KanbanView
              datasheet={activeDatasheet}
              records={visibleRecords}
              locale={workspace.locale}
              isDark={isDark}
              copy={copy}
              onTransitionStage={handleTransitionStage}
              onAddRecordInStage={handleAddRecordInStage}
              onInspectRecord={setInspectedRecordId}
            />
          )}

          {workspace.activeView === 'gallery' && (
            <GalleryView
              datasheet={activeDatasheet}
              allDatasheets={workspace.datasheets}
              records={visibleRecords}
              locale={workspace.locale}
              isDark={isDark}
              copy={copy}
              onUpdateCell={handleUpdateCell}
              onInspectRecord={setInspectedRecordId}
            />
          )}

          {workspace.activeView === 'gantt' && (
            <GanttView
              datasheet={activeDatasheet}
              records={visibleRecords}
              locale={workspace.locale}
              isDark={isDark}
              copy={copy}
              onNudgeSchedule={handleNudgeSchedule}
              onInspectRecord={setInspectedRecordId}
            />
          )}
        </div>
      </main>

      {/* Record Inspector Drawer */}
      <RecordDetailModal
        datasheet={activeDatasheet}
        allDatasheets={workspace.datasheets}
        record={inspectedRecord}
        locale={workspace.locale}
        isDark={isDark}
        copy={copy}
        onClose={() => setInspectedRecordId(null)}
        onUpdateCell={handleUpdateCell}
        onDuplicateRecord={handleDuplicateRecord}
        onDeleteRecord={handleDeleteRecord}
        onJumpToLinkedRecord={handleJumpToLinkedRecord}
      />

      {/* Add Field Modal */}
      <AddFieldModal
        open={addFieldOpen}
        datasheets={workspace.datasheets}
        activeDatasheetId={activeDatasheet.id}
        locale={workspace.locale}
        copy={copy}
        onClose={() => setAddFieldOpen(false)}
        onCreateField={handleCreateField}
      />

      {/* CSV / JSON Portability Modal */}
      <PortabilityModal
        open={portabilityOpen}
        workspace={workspace}
        activeDatasheet={activeDatasheet}
        locale={workspace.locale}
        copy={copy}
        onClose={() => setPortabilityOpen(false)}
        onImportCsv={(updated) => updateActiveDatasheet(() => updated)}
        onImportWorkspace={(next) => {
          setWorkspace(next);
          setPortabilityOpen(false);
        }}
      />

      {/* On-Demand AI Datasheet Architect Drawer (ONLY place mounting <nimi-model-pill>) */}
      <AiArchitectDrawer
        open={aiDrawerOpen}
        copy={copy}
        locale={workspace.locale}
        activeDatasheet={activeDatasheet}
        requireRuntimeFn={requireRuntimeFn}
        registerAbortHandler={registerAiAbortHandler}
        onClose={() => setAiDrawerOpen(false)}
        onApplyDraft={handleApplyAiDraft}
      />
    </div>
  );
}
