import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Sparkles,
  Square,
  Table2,
  Wand2,
  X,
} from 'lucide-react';
import type { UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet } from '@/core/types';
import {
  buildGenerateRecordsMessages,
  buildNewDatasheetMessages,
  parseArchitectResponse,
  SAMPLE_NEW_SHEET_PROMPTS,
  SAMPLE_RECORDS_PROMPTS,
  type ArchitectDraft,
  type ArchitectMode,
} from '@/nimi/architect';
import {
  APITABLE_AI_MAX_TOKENS,
  SLOT_SCHEMA_ARCHITECT,
  streamSchemaArchitectTurn,
  type RequireRuntimeFn,
} from '@/nimi/runtime';

export interface AiArchitectDrawerProps {
  readonly open: boolean;
  readonly copy: UiCopy;
  readonly locale: AppLocale;
  readonly activeDatasheet: Datasheet;
  readonly requireRuntimeFn?: RequireRuntimeFn;
  readonly registerAbortHandler?: (abort: () => void) => () => void;
  readonly onClose: () => void;
  readonly onApplyDraft: (draft: ArchitectDraft) => void;
}

/**
 * On-demand AI Datasheet Architect Drawer (`data-testid="api-ai-drawer"`).
 * Mounts `<nimi-model-pill slot-id="schema_architect">` ONLY while open.
 */
export function AiArchitectDrawer({
  open,
  copy,
  locale,
  activeDatasheet,
  requireRuntimeFn,
  registerAbortHandler,
  onClose,
  onApplyDraft,
}: AiArchitectDrawerProps) {
  const [mode, setMode] = useState<ArchitectMode>('records');
  const [prompt, setPrompt] = useState('');
  const [streaming, setStreaming] = useState(false);
  const [streamPreview, setStreamPreview] = useState('');
  const [draft, setDraft] = useState<ArchitectDraft | null>(null);
  const [errorText, setErrorText] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!registerAbortHandler) return undefined;
    return registerAbortHandler(() => {
      abortRef.current?.abort();
      abortRef.current = null;
      setStreaming(false);
    });
  }, [registerAbortHandler]);

  if (!open) return null;

  const handleLoadSample = () => {
    setErrorText(null);
    setPrompt(
      mode === 'records'
        ? SAMPLE_RECORDS_PROMPTS[locale]
        : SAMPLE_NEW_SHEET_PROMPTS[locale],
    );
  };

  const handleCancel = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleGenerate = async () => {
    const trimmed = prompt.trim();
    if (!trimmed) {
      setErrorText(
        locale === 'zh'
          ? '请先输入需求描述，或点击「填入示例需求」。'
          : 'Please enter a brief or click "Load Sample Brief".',
      );
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setStreaming(true);
    setErrorText(null);
    setDraft(null);
    setStreamPreview('');

    const messages =
      mode === 'new-datasheet'
        ? buildNewDatasheetMessages(trimmed, locale)
        : buildGenerateRecordsMessages(trimmed, activeDatasheet, locale);

    const res = await streamSchemaArchitectTurn({
      feature: 'AI Datasheet Architect',
      messages,
      maxTokens: APITABLE_AI_MAX_TOKENS,
      signal: controller.signal,
      onDelta: (_chunk, fullText) => {
        setStreamPreview(fullText);
      },
      requireRuntimeFn,
    });

    if (abortRef.current === controller) {
      abortRef.current = null;
    }
    setStreaming(false);

    if (res.status === 'connection-required') {
      // Nimi Center handles connection / slot setup without redundant error toasts.
      return;
    }
    if (res.status === 'canceled') {
      return;
    }
    if (res.status === 'failed') {
      setErrorText(res.message);
      return;
    }

    const parsed = parseArchitectResponse(res.text);
    if (!parsed.valid || !parsed.draft) {
      setErrorText(parsed.errorSummary ?? 'Unable to parse AI Datasheet Architect output.');
      return;
    }

    setDraft(parsed.draft);
  };

  const handleApply = () => {
    if (!draft) return;
    onApplyDraft(draft);
    setDraft(null);
    setStreamPreview('');
    setErrorText(null);
  };

  const sheetTitle =
    locale === 'zh' ? activeDatasheet.nameZh || activeDatasheet.name : activeDatasheet.name;

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end"
      style={{ backgroundColor: 'rgba(18, 20, 28, 0.42)' }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <section
        data-testid="api-ai-drawer"
        aria-label={copy.aiDrawerTitle}
        className="w-full max-w-lg h-full flex flex-col border-l shadow-2xl"
        style={{
          backgroundColor: 'var(--api-surface)',
          borderColor: 'var(--api-border-strong)',
        }}
      >
        {/* Drawer Header */}
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between gap-3 shrink-0"
          style={{ borderColor: 'var(--api-border)' }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="flex items-center justify-center w-7 h-7 rounded-lg shrink-0"
              style={{
                backgroundColor: 'var(--api-accent-soft)',
                color: 'var(--api-accent)',
              }}
            >
              <Sparkles size={15} />
            </span>
            <h2 className="text-sm font-bold m-0 truncate">{copy.aiDrawerTitle}</h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <nimi-model-pill slot-id={SLOT_SCHEMA_ARCHITECT}></nimi-model-pill>
            <button
              type="button"
              onClick={onClose}
              aria-label={copy.closeLabel}
              className="p-1.5 rounded-md border cursor-pointer"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
                color: 'var(--api-text-secondary)',
              }}
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Mode Switcher */}
          <div
            className="grid grid-cols-2 gap-1 p-1 rounded-lg border"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
            }}
          >
            <button
              type="button"
              onClick={() => {
                setMode('records');
                setErrorText(null);
              }}
              className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === 'records' ? 'var(--api-surface)' : 'transparent',
                color: mode === 'records' ? 'var(--api-accent)' : 'var(--api-text-secondary)',
              }}
            >
              {copy.aiModeRecords}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('new-datasheet');
                setErrorText(null);
              }}
              className="px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer transition-colors"
              style={{
                backgroundColor: mode === 'new-datasheet' ? 'var(--api-surface)' : 'transparent',
                color:
                  mode === 'new-datasheet' ? 'var(--api-accent)' : 'var(--api-text-secondary)',
              }}
            >
              {copy.aiModeNewSheet}
            </button>
          </div>

          {/* Target Context */}
          <div
            className="px-3 py-2 rounded-lg border flex items-center justify-between text-xs"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
          >
            <span className="inline-flex items-center gap-1.5 truncate">
              <Table2 size={13} style={{ color: 'var(--api-accent)' }} />
              <span className="truncate">{sheetTitle}</span>
            </span>
            <span className="tabular-nums text-[11px] shrink-0" style={{ color: 'var(--api-muted)' }}>
              {activeDatasheet.fields.length} {copy.fieldsUnit} · {activeDatasheet.records.length}{' '}
              {copy.recordsUnit}
            </span>
          </div>

          {/* Prompt Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="api-ai-prompt-textarea"
                className="text-xs font-semibold"
                style={{ color: 'var(--api-text-secondary)' }}
              >
                {copy.aiBriefLabel}
              </label>
              <button
                type="button"
                data-testid="api-ai-sample-btn"
                onClick={handleLoadSample}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium cursor-pointer"
                style={{
                  backgroundColor: 'var(--api-accent-soft)',
                  borderColor: 'var(--api-accent)',
                  color: 'var(--api-accent)',
                }}
              >
                <Wand2 size={11} />
                <span>{copy.aiSampleBtn}</span>
              </button>
            </div>

            <textarea
              id="api-ai-prompt-textarea"
              data-testid="api-ai-input"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder={copy.aiInputPlaceholder}
              className="w-full p-3 rounded-xl border text-xs leading-relaxed outline-none resize-y"
              style={{
                backgroundColor: 'var(--api-bg)',
                borderColor: 'var(--api-border-strong)',
                color: 'var(--api-text)',
              }}
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                data-testid="api-ai-generate-btn"
                disabled={streaming}
                onClick={() => void handleGenerate()}
                className="flex-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: 'var(--api-accent)' }}
              >
                <Sparkles size={13} />
                <span>{streaming ? copy.aiGenerating : copy.aiGenerateBtn}</span>
              </button>

              {streaming && (
                <button
                  type="button"
                  onClick={handleCancel}
                  className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: 'var(--api-surface-subtle)',
                    borderColor: 'var(--api-border)',
                    color: 'var(--api-text-secondary)',
                  }}
                >
                  <Square size={11} />
                  <span>{copy.aiCancelBtn}</span>
                </button>
              )}
            </div>
          </div>

          {/* Error Alert */}
          {errorText && (
            <div
              data-testid="api-ai-error"
              role="alert"
              className="p-3 rounded-lg border flex items-start gap-2 text-xs"
              style={{
                backgroundColor: 'var(--api-rose-soft)',
                borderColor: 'var(--api-rose)',
                color: 'var(--api-rose)',
              }}
            >
              <AlertCircle size={15} className="shrink-0 mt-0.5" />
              <span>{errorText}</span>
            </div>
          )}

          {/* Live Stream Preview */}
          {streaming && streamPreview && (
            <div
              className="p-3 rounded-lg border text-[11px] font-mono max-h-36 overflow-y-auto whitespace-pre-wrap"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-border)',
                color: 'var(--api-text-secondary)',
              }}
            >
              {streamPreview}
            </div>
          )}

          {/* Parsed Structured Preview + 1-Click Apply */}
          {draft && (
            <div
              className="rounded-xl border p-4 space-y-3"
              style={{
                backgroundColor: 'var(--api-surface-subtle)',
                borderColor: 'var(--api-emerald)',
              }}
            >
              <div className="space-y-1">
                <div
                  className="inline-flex items-center gap-1 text-[11px] font-semibold"
                  style={{ color: 'var(--api-emerald)' }}
                >
                  <CheckCircle2 size={13} />
                  <span>
                    {draft.kind === 'new-datasheet'
                      ? copy.aiReadySheetTitle
                      : copy.aiReadyRecordsTitle}
                  </span>
                </div>
                {draft.newDatasheet && (
                  <h3 className="text-sm font-bold m-0">
                    {draft.newDatasheet.icon} {draft.newDatasheet.nameZh} · {draft.newDatasheet.name}
                  </h3>
                )}
                <p className="text-xs m-0" style={{ color: 'var(--api-text-secondary)' }}>
                  {draft.summary}
                </p>
              </div>

              {draft.newDatasheet && (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {draft.newDatasheet.fields.map((f) => (
                    <span
                      key={f.name}
                      className="px-2 py-0.5 rounded-full text-[10px] font-medium border"
                      style={{
                        backgroundColor: 'var(--api-surface)',
                        borderColor: 'var(--api-border)',
                        color: 'var(--api-text-secondary)',
                      }}
                    >
                      {f.name} · <span className="font-mono">{f.type}</span>
                    </span>
                  ))}
                </div>
              )}

              <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                {draft.records.slice(0, 6).map((row, idx) => {
                  const entries = Object.entries(row);
                  const firstVal = entries[0]?.[1];
                  const rest = entries.slice(1, 5);
                  return (
                    <div
                      key={idx}
                      className="p-2.5 rounded-lg border text-xs space-y-1"
                      style={{
                        backgroundColor: 'var(--api-surface)',
                        borderColor: 'var(--api-border)',
                      }}
                    >
                      <div className="font-semibold truncate">{String(firstVal ?? `Record ${idx + 1}`)}</div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px]" style={{ color: 'var(--api-muted)' }}>
                        {rest.map(([k, v]) => (
                          <span key={k}>
                            <strong style={{ color: 'var(--api-text-secondary)' }}>{k}:</strong>{' '}
                            {Array.isArray(v) ? v.join(', ') : String(v ?? '—')}
                          </span>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                data-testid="api-ai-apply-btn"
                onClick={handleApply}
                className="w-full py-2.5 px-4 rounded-lg text-xs font-bold text-white cursor-pointer"
                style={{ backgroundColor: 'var(--api-accent)' }}
              >
                {draft.kind === 'new-datasheet'
                  ? copy.aiApplySheetBtn
                  : `${copy.aiApplyRecordsBtn} (+${draft.records.length})`}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
