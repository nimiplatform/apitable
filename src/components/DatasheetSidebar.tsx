import { ArrowDownUp, FolderKanban, Plus, RotateCcw, Table2 } from 'lucide-react';
import type { UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet } from '@/core/types';
import { ApiTableLogo } from './ApiTableLogo';

export interface DatasheetSidebarProps {
  readonly datasheets: readonly Datasheet[];
  readonly activeDatasheetId: string;
  readonly locale: AppLocale;
  readonly copy: UiCopy;
  readonly onSelectDatasheet: (id: string) => void;
  readonly onCreateDatasheet: () => void;
  readonly onOpenPortability: () => void;
  readonly onResetDemo: () => void;
}

export function DatasheetSidebar({
  datasheets,
  activeDatasheetId,
  locale,
  copy,
  onSelectDatasheet,
  onCreateDatasheet,
  onOpenPortability,
  onResetDemo,
}: DatasheetSidebarProps) {
  return (
    <aside
      className="w-60 shrink-0 h-full flex flex-col border-r select-none"
      style={{
        backgroundColor: 'var(--api-surface)',
        borderColor: 'var(--api-border)',
      }}
    >
      {/* Brand Header */}
      <div
        className="px-4 py-3.5 border-b flex items-center gap-2.5"
        style={{ borderColor: 'var(--api-border)' }}
      >
        <ApiTableLogo size={28} />
        <div className="min-w-0">
          <div className="text-sm font-bold tracking-tight truncate">{copy.appTitle}</div>
          <div className="text-[11px] truncate" style={{ color: 'var(--api-muted)' }}>
            {copy.workspaceHeader}
          </div>
        </div>
      </div>

      {/* Datasheet Tree */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-1">
        <div className="px-2 pb-1.5 flex items-center justify-between">
          <span
            className="text-[11px] font-semibold uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: 'var(--api-muted)' }}
          >
            <FolderKanban size={12} />
            <span>{copy.datasheetsLabel}</span>
          </span>
          <button
            type="button"
            onClick={onCreateDatasheet}
            title={copy.newDatasheet}
            aria-label={copy.newDatasheet}
            className="p-1 rounded-md cursor-pointer transition-colors"
            style={{ color: 'var(--api-accent)', backgroundColor: 'var(--api-accent-soft)' }}
          >
            <Plus size={13} />
          </button>
        </div>

        {datasheets.map((ds) => {
          const active = ds.id === activeDatasheetId;
          const label = locale === 'zh' ? ds.nameZh || ds.name : ds.name;
          return (
            <button
              key={ds.id}
              type="button"
              data-testid={`api-sheet-${ds.id}`}
              onClick={() => onSelectDatasheet(ds.id)}
              className="w-full px-2.5 py-2 rounded-lg flex items-center justify-between gap-2 text-left text-xs font-medium cursor-pointer transition-colors"
              style={{
                backgroundColor: active ? 'var(--api-accent-soft)' : 'transparent',
                color: active ? 'var(--api-accent)' : 'var(--api-text)',
                fontWeight: active ? 600 : 500,
              }}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="text-sm leading-none shrink-0" aria-hidden="true">
                  {ds.icon || <Table2 size={14} />}
                </span>
                <span className="truncate">{label}</span>
              </span>
              <span
                className="text-[10px] px-1.5 py-0.5 rounded-full tabular-nums shrink-0"
                style={{
                  backgroundColor: active ? 'var(--api-accent)' : 'var(--api-surface-subtle)',
                  color: active ? '#ffffff' : 'var(--api-muted)',
                }}
              >
                {ds.records.length}
              </span>
            </button>
          );
        })}
      </div>

      {/* Bottom Workspace Utilities */}
      <div
        className="p-2.5 border-t space-y-1.5"
        style={{ borderColor: 'var(--api-border)' }}
      >
        <button
          type="button"
          onClick={onOpenPortability}
          className="w-full px-3 py-2 rounded-lg border flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors"
          style={{
            backgroundColor: 'var(--api-surface-subtle)',
            borderColor: 'var(--api-border)',
            color: 'var(--api-text-secondary)',
          }}
        >
          <ArrowDownUp size={13} style={{ color: 'var(--api-accent)' }} />
          <span>{copy.portabilityBtn}</span>
        </button>

        <button
          type="button"
          onClick={onResetDemo}
          className="w-full px-3 py-1.5 rounded-lg flex items-center gap-2 text-[11px] font-medium cursor-pointer transition-colors"
          style={{ color: 'var(--api-muted)' }}
        >
          <RotateCcw size={12} />
          <span>{copy.resetDemoBtn}</span>
        </button>
      </div>
    </aside>
  );
}
