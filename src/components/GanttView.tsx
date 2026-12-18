import { useState } from 'react';
import { CalendarRange, ChevronLeft, ChevronRight, PlusCircle } from 'lucide-react';
import { computeGanttTimeline } from '@/core/datasheet';
import type { UiCopy } from '@/core/i18n';
import type { AppLocale, Datasheet, DatasheetRecord } from '@/core/types';
import { getPillTheme } from './pillColors';

export interface GanttViewProps {
  readonly datasheet: Datasheet;
  readonly records: readonly DatasheetRecord[];
  readonly locale: AppLocale;
  readonly isDark: boolean;
  readonly copy: UiCopy;
  readonly onNudgeSchedule: (
    recordId: string,
    delta: { readonly shiftDays?: number; readonly extendEndDays?: number },
  ) => void;
  readonly onInspectRecord: (recordId: string) => void;
}

const ROW_HEIGHT = 44;
const HEADER_HEIGHT = 38;
const LEFT_COL_WIDTH = 240;

export function GanttView({
  datasheet,
  records,
  locale,
  isDark,
  copy,
  onNudgeSchedule,
  onInspectRecord,
}: GanttViewProps) {
  const [dayWidth, setDayWidth] = useState<number>(24);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const timeline = computeGanttTimeline(datasheet, records, locale);

  if (timeline.items.length === 0) {
    return (
      <div className="h-full flex items-center justify-center p-8 text-xs" style={{ color: 'var(--api-muted)' }}>
        {copy.ganttNoDates}
      </div>
    );
  }

  const chartWidth = Math.max(640, timeline.totalDays * dayWidth);
  const svgHeight = HEADER_HEIGHT + timeline.items.length * ROW_HEIGHT + 16;
  const selectedItem = timeline.items.find((it) => it.recordId === selectedId) ?? timeline.items[0]!;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Gantt controls strip */}
      <div
        className="px-4 py-2 border-b flex items-center justify-between gap-3 flex-wrap text-xs shrink-0"
        style={{ backgroundColor: 'var(--api-surface)', borderColor: 'var(--api-border)' }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <CalendarRange size={14} style={{ color: 'var(--api-accent)' }} />
          <span className="font-semibold truncate max-w-[220px]">{selectedItem.title}</span>
          <span className="tabular-nums text-[11px]" style={{ color: 'var(--api-muted)' }}>
            {selectedItem.startIso} → {selectedItem.endIso} ({selectedItem.durationDays}
            {copy.ganttDaysUnit})
          </span>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => onNudgeSchedule(selectedItem.recordId, { shiftDays: -3 })}
            className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
          >
            <ChevronLeft size={12} />
            <span>{copy.ganttShiftEarlier}</span>
          </button>

          <button
            type="button"
            onClick={() => onNudgeSchedule(selectedItem.recordId, { shiftDays: 3 })}
            className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--api-surface-subtle)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-text-secondary)',
            }}
          >
            <span>{copy.ganttShiftLater}</span>
            <ChevronRight size={12} />
          </button>

          <button
            type="button"
            onClick={() => onNudgeSchedule(selectedItem.recordId, { extendEndDays: 3 })}
            className="px-2 py-1 rounded border text-[11px] font-medium inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: 'var(--api-accent-soft)',
              borderColor: 'var(--api-accent)',
              color: 'var(--api-accent)',
            }}
          >
            <PlusCircle size={12} />
            <span>{copy.ganttExtend}</span>
          </button>

          <div
            className="ml-2 inline-flex items-center rounded border p-0.5 text-[11px]"
            style={{
              borderColor: 'var(--api-border)',
              backgroundColor: 'var(--api-surface-subtle)',
            }}
          >
            <button
              type="button"
              onClick={() => setDayWidth(18)}
              className="px-2 py-0.5 rounded cursor-pointer"
              style={{
                backgroundColor: dayWidth === 18 ? 'var(--api-surface)' : 'transparent',
                color: dayWidth === 18 ? 'var(--api-accent)' : 'var(--api-muted)',
              }}
            >
              {locale === 'zh' ? '紧凑' : 'Compact'}
            </button>
            <button
              type="button"
              onClick={() => setDayWidth(24)}
              className="px-2 py-0.5 rounded cursor-pointer"
              style={{
                backgroundColor: dayWidth === 24 ? 'var(--api-surface)' : 'transparent',
                color: dayWidth === 24 ? 'var(--api-accent)' : 'var(--api-muted)',
              }}
            >
              {locale === 'zh' ? '标准' : 'Normal'}
            </button>
            <button
              type="button"
              onClick={() => setDayWidth(34)}
              className="px-2 py-0.5 rounded cursor-pointer"
              style={{
                backgroundColor: dayWidth === 34 ? 'var(--api-surface)' : 'transparent',
                color: dayWidth === 34 ? 'var(--api-accent)' : 'var(--api-muted)',
              }}
            >
              {locale === 'zh' ? '展开' : 'Wide'}
            </button>
          </div>
        </div>
      </div>

      {/* Split Task List + Interactive SVG Timeline */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Task List */}
        <div
          className="shrink-0 overflow-y-auto border-r"
          style={{
            width: LEFT_COL_WIDTH,
            backgroundColor: 'var(--api-surface)',
            borderColor: 'var(--api-border)',
          }}
        >
          <div
            className="px-3 flex items-center text-[11px] font-semibold border-b"
            style={{
              height: HEADER_HEIGHT,
              backgroundColor: 'var(--api-header-bg)',
              borderColor: 'var(--api-border)',
              color: 'var(--api-muted)',
            }}
          >
            {locale === 'zh' ? '排期任务' : 'Scheduled Task'} ({timeline.items.length})
          </div>
          {timeline.items.map((item) => {
            const active = item.recordId === selectedItem.recordId;
            return (
              <button
                key={item.recordId}
                type="button"
                onClick={() => setSelectedId(item.recordId)}
                onDoubleClick={() => onInspectRecord(item.recordId)}
                className="w-full px-3 flex flex-col justify-center text-left border-b cursor-pointer transition-colors"
                style={{
                  height: ROW_HEIGHT,
                  borderColor: 'var(--api-border)',
                  backgroundColor: active ? 'var(--api-accent-soft)' : 'transparent',
                }}
              >
                <span className="text-xs font-medium truncate w-full">{item.title}</span>
                <span
                  className="text-[10px] tabular-nums truncate w-full"
                  style={{ color: 'var(--api-muted)' }}
                >
                  {item.startIso.slice(5)} → {item.endIso.slice(5)} · {item.durationDays}
                  {copy.ganttDaysUnit}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right Interactive SVG Canvas */}
        <div className="flex-1 overflow-auto" style={{ backgroundColor: 'var(--api-bg)' }}>
          <svg
            data-testid="api-gantt-svg"
            width={chartWidth}
            height={svgHeight}
            role="img"
            aria-label="APITable Gantt Timeline"
            className="block"
          >
            {/* Header background */}
            <rect
              x={0}
              y={0}
              width={chartWidth}
              height={HEADER_HEIGHT}
              fill="var(--api-header-bg)"
            />
            <line
              x1={0}
              y1={HEADER_HEIGHT}
              x2={chartWidth}
              y2={HEADER_HEIGHT}
              stroke="var(--api-border)"
            />

            {/* Vertical date ticks & labels */}
            {timeline.ticks.map((tick) => {
              const x = tick.dayOffset * dayWidth;
              return (
                <g key={tick.iso}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={svgHeight}
                    stroke="var(--api-border)"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={x + 6}
                    y={23}
                    fontSize={11}
                    fontWeight={600}
                    fill="var(--api-muted)"
                  >
                    {tick.label}
                  </text>
                </g>
              );
            })}

            {/* Row stripes & horizontal dividers */}
            {timeline.items.map((item, idx) => {
              const y = HEADER_HEIGHT + idx * ROW_HEIGHT;
              const isSelected = item.recordId === selectedItem.recordId;
              return (
                <g key={`row-${item.recordId}`}>
                  <rect
                    x={0}
                    y={y}
                    width={chartWidth}
                    height={ROW_HEIGHT}
                    fill={
                      isSelected
                        ? 'var(--api-accent-soft)'
                        : idx % 2 === 0
                          ? 'var(--api-surface)'
                          : 'var(--api-surface-subtle)'
                    }
                  />
                  <line
                    x1={0}
                    y1={y + ROW_HEIGHT}
                    x2={chartWidth}
                    y2={y + ROW_HEIGHT}
                    stroke="var(--api-border)"
                  />
                </g>
              );
            })}

            {/* Today marker */}
            {timeline.todayOffset !== null && (
              <g>
                <line
                  x1={timeline.todayOffset * dayWidth + dayWidth / 2}
                  y1={0}
                  x2={timeline.todayOffset * dayWidth + dayWidth / 2}
                  y2={svgHeight}
                  stroke="#f43f5e"
                  strokeWidth={2}
                />
                <rect
                  x={timeline.todayOffset * dayWidth + dayWidth / 2 - 20}
                  y={4}
                  width={40}
                  height={16}
                  rx={8}
                  fill="#f43f5e"
                />
                <text
                  x={timeline.todayOffset * dayWidth + dayWidth / 2}
                  y={15}
                  textAnchor="middle"
                  fontSize={9}
                  fontWeight={700}
                  fill="#ffffff"
                >
                  {copy.ganttToday}
                </text>
              </g>
            )}

            {/* Schedule Bars */}
            {timeline.items.map((item, idx) => {
              const x = item.startDayOffset * dayWidth + 2;
              const barWidth = Math.max(dayWidth - 4, item.durationDays * dayWidth - 4);
              const y = HEADER_HEIGHT + idx * ROW_HEIGHT + 9;
              const barHeight = ROW_HEIGHT - 18;
              const pill = getPillTheme(item.stageColor, isDark);
              const progressWidth =
                item.progressPct !== null
                  ? Math.round((barWidth * item.progressPct) / 100)
                  : 0;
              const active = item.recordId === selectedItem.recordId;

              return (
                <g
                  key={item.recordId}
                  data-gantt-bar={item.recordId}
                  onClick={() => setSelectedId(item.recordId)}
                  onDoubleClick={() => onInspectRecord(item.recordId)}
                  style={{ cursor: 'pointer' }}
                >
                  <title>
                    {`${item.title}\n${item.startIso} → ${item.endIso} (${item.durationDays}d)`}
                  </title>
                  <rect
                    x={x}
                    y={y}
                    width={barWidth}
                    height={barHeight}
                    rx={6}
                    fill={pill.bar}
                    fillOpacity={0.28}
                    stroke={active ? 'var(--api-text)' : pill.bar}
                    strokeWidth={active ? 1.8 : 1.2}
                  />
                  {progressWidth > 0 ? (
                    <rect
                      x={x}
                      y={y}
                      width={Math.min(barWidth, progressWidth)}
                      height={barHeight}
                      rx={6}
                      fill={pill.bar}
                      fillOpacity={0.85}
                    />
                  ) : (
                    <rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx={6}
                      fill={pill.bar}
                      fillOpacity={0.78}
                    />
                  )}
                  <text
                    x={x + 8}
                    y={y + barHeight / 2 + 4}
                    fontSize={11}
                    fontWeight={600}
                    fill="#ffffff"
                  >
                    {item.stageLabel ? `${item.stageLabel} · ` : ''}
                    {item.progressPct !== null
                      ? `${item.progressPct}%`
                      : `${item.durationDays}${copy.ganttDaysUnit}`}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>
    </div>
  );
}
