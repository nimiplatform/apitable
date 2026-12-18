import { beforeEach, describe, expect, it } from 'vitest';
import {
  addFieldToDatasheet,
  addIsoDays,
  addRecordToDatasheet,
  buildKanbanColumns,
  coerceCellValue,
  computeColumnSummary,
  computeGanttTimeline,
  diffIsoDays,
  evaluateFormula,
  evaluateRecordFormulas,
  exportDatasheetToCsv,
  exportWorkspaceToJson,
  formatCellForDisplay,
  groupDatasheetRecords,
  importCsvIntoDatasheet,
  importWorkspaceFromJson,
  loadWorkspace,
  nudgeRecordSchedule,
  queryDatasheetRecords,
  resolveLinkedRecordTitles,
  saveWorkspace,
  transitionKanbanRecordStage,
  updateDatasheetCell,
} from '@/core/datasheet';
import { createSeedWorkspace } from '@/core/seed';

describe('APITable Typed Fields & Deterministic Formula Engine', () => {
  it('coerces and formats all 10 typed fields including relational cross-table Links', () => {
    const ws = createSeedWorkspace();
    const roadmap = ws.datasheets[0]!;
    const feedback = ws.datasheets[1]!;

    expect(ws.datasheets).toHaveLength(3);
    expect(roadmap.records).toHaveLength(7);
    expect(feedback.records).toHaveLength(6);
    expect(ws.datasheets[2]!.records).toHaveLength(6);

    const budgetField = roadmap.fields.find((f) => f.id === 'f-budget')!;
    expect(coerceCellValue(budgetField, '¥52,000')).toBe(52000);

    const ratingField = roadmap.fields.find((f) => f.id === 'f-rating')!;
    expect(coerceCellValue(ratingField, 9)).toBe(5);
    expect(coerceCellValue(ratingField, -2)).toBe(0);

    const checkboxField = roadmap.fields.find((f) => f.id === 'f-shipped')!;
    expect(coerceCellValue(checkboxField, 'true')).toBe(true);
    expect(coerceCellValue(checkboxField, 'false')).toBe(false);

    const dateField = roadmap.fields.find((f) => f.id === 'f-start')!;
    expect(coerceCellValue(dateField, '2026/7/5')).toBe('2026-07-05');

    const stageField = roadmap.fields.find((f) => f.id === 'f-stage')!;
    expect(coerceCellValue(stageField, 'In Progress')).toBe('opt-progress');
    expect(coerceCellValue(stageField, '已发布')).toBe('opt-launched');

    const multiField = roadmap.fields.find((f) => f.id === 'f-tags')!;
    expect(coerceCellValue(multiField, 'Formula, AI Architect')).toEqual(['tag-formula', 'tag-ai']);

    // Relational Link resolves target record title in Product Roadmap
    const linkField = feedback.fields.find((f) => f.id === 'f-roadmap-link')!;
    const resolved = resolveLinkedRecordTitles(linkField, feedback.records[0]!.cells['f-roadmap-link'], ws.datasheets);
    expect(resolved).toHaveLength(1);
    expect(resolved[0]?.title).toContain('Safe Formula Engine');

    const formatted = formatCellForDisplay(feedback, linkField, feedback.records[0]!, ws.datasheets, 'en');
    expect(formatted).toContain('Safe Formula Engine');
  });

  it('evaluates deterministic formulas (SUM, AVG, IF, ROUND, arithmetic, DAYS) without eval', () => {
    const ws = createSeedWorkspace();
    const roadmap = ws.datasheets[0]!;
    const rec = roadmap.records[2]!; // Done: 14, Total: 16, Budget: 32000, Start: 2026-06-15, End: 2026-07-02

    // {Done} / {Total}
    const ratio = evaluateFormula('{Done} / {Total}', { fields: roadmap.fields, record: rec });
    expect(ratio.ok).toBe(true);
    expect(ratio.value).toBeCloseTo(0.875, 5);

    // {FieldA} * {FieldB}
    const mult = evaluateFormula('{Done} * {Impact}', { fields: roadmap.fields, record: rec });
    expect(mult.ok).toBe(true);
    expect(mult.value).toBe(70);

    // SUM, AVG, ROUND, IF
    const sumRes = evaluateFormula('SUM({Done}, {Total}, 10)', { fields: roadmap.fields, record: rec });
    expect(sumRes.value).toBe(40);

    const avgRes = evaluateFormula('AVG({Done}, {Total})', { fields: roadmap.fields, record: rec });
    expect(avgRes.value).toBe(15);

    const ifRes = evaluateFormula('IF({Priority} = "P0", ROUND({Budget} * 1.15, 0), {Budget})', {
      fields: roadmap.fields,
      record: rec,
    });
    expect(ifRes.ok).toBe(true);
    expect(ifRes.value).toBe(36800);

    const daysRes = evaluateFormula('DAYS({End}, {Start})', { fields: roadmap.fields, record: rec });
    expect(daysRes.ok).toBe(true);
    expect(daysRes.value).toBe(17);

    // Record formulas map
    const map = evaluateRecordFormulas(roadmap, rec);
    expect(map['f-progress']?.value).toBe(88);
    expect(map['f-progress']?.formatted).toBe('88%');

    // Safe error handling: division by zero & unknown field
    const divZero = evaluateFormula('{Done} / 0', { fields: roadmap.fields, record: rec });
    expect(divZero.ok).toBe(false);
    expect(divZero.error).toBe('#DIV/0!');

    const unknownField = evaluateFormula('{NonExistent} + 1', { fields: roadmap.fields, record: rec });
    expect(unknownField.ok).toBe(false);
    expect(unknownField.error).toBe('#FIELD?');

    // Cycle detection when a Formula field references itself
    const cyclicFields = [
      ...roadmap.fields,
      { id: 'f-cyc', name: 'Loop', type: 'Formula' as const, formulaExpression: '{Loop} + 1' },
    ];
    const cyclicRes = evaluateFormula('{Loop} + 1', {
      fields: cyclicFields,
      record: rec,
      visitedFieldIds: new Set(['f-cyc']),
    });
    expect(cyclicRes.ok).toBe(false);
    expect(cyclicRes.error).toBe('#CYCLE!');
  });

  it('supports adding custom Formula fields, filtering, sorting, grouping, and summary aggregations', () => {
    const ws = createSeedWorkspace();
    let roadmap = ws.datasheets[0]!;

    const added = addFieldToDatasheet(roadmap, {
      name: 'Remaining',
      nameZh: '剩余点数',
      type: 'Formula',
      formulaExpression: '{Total} - {Done}',
    });
    roadmap = added.datasheet;

    // Filter P0 milestones
    const p0Rows = queryDatasheetRecords(roadmap, ws.datasheets, {
      filter: { fieldId: 'f-priority', operator: 'equals', value: 'P0' },
      sort: { fieldId: 'f-budget', direction: 'desc' },
    });
    expect(p0Rows.length).toBe(4);
    expect(p0Rows[0]?.cells['f-budget']).toBe(48000);

    // Group by stage
    const groups = groupDatasheetRecords(roadmap, roadmap.records, 'f-stage', ws.datasheets, 'en');
    expect(groups.map((g) => g.label)).toEqual(['Backlog', 'In Progress', 'In Review', 'Launched']);

    // Summary footer aggregations (Remaining = 0 + 0 + 2 + 6 + 6 + 1 + 7 = 22)
    const budgetField = roadmap.fields.find((f) => f.id === 'f-budget')!;
    const shippedField = roadmap.fields.find((f) => f.id === 'f-shipped')!;
    expect(computeColumnSummary(roadmap, budgetField, roadmap.records, 'sum')).toBe('¥227,000');
    expect(computeColumnSummary(roadmap, shippedField, roadmap.records, 'checked_pct')).toBe('29%');
    expect(computeColumnSummary(roadmap, added.field, roadmap.records, 'sum')).toBe('22');
  });
});

describe('Kanban Stage Transitions, Gantt Date Range Math & CSV/JSON Portability', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('transitions Kanban cards across SingleSelect stages with step +1/-1 and direct optionId', () => {
    const ws = createSeedWorkspace();
    const roadmap = ws.datasheets[0]!;

    // rec-rm-7 starts in Backlog (opt-backlog)
    const initialCols = buildKanbanColumns(roadmap, roadmap.records);
    expect(initialCols.field?.id).toBe('f-stage');
    expect(initialCols.columns.find((c) => c.option.id === 'opt-backlog')?.records.map((r) => r.id)).toContain(
      'rec-rm-7',
    );

    // Step forward -> In Progress
    const movedForward = transitionKanbanRecordStage(roadmap, 'rec-rm-7', 'f-stage', { step: 1 });
    expect(movedForward.records.find((r) => r.id === 'rec-rm-7')?.cells['f-stage']).toBe('opt-progress');

    // Direct jump -> Launched
    const jumped = transitionKanbanRecordStage(movedForward, 'rec-rm-7', 'f-stage', {
      optionId: 'opt-launched',
    });
    expect(jumped.records.find((r) => r.id === 'rec-rm-7')?.cells['f-stage']).toBe('opt-launched');

    // Step back -> In Review
    const movedBack = transitionKanbanRecordStage(jumped, 'rec-rm-7', 'f-stage', { step: -1 });
    expect(movedBack.records.find((r) => r.id === 'rec-rm-7')?.cells['f-stage']).toBe('opt-review');
  });

  it('computes accurate Gantt date ranges and updates schedule bars via nudgeRecordSchedule', () => {
    expect(diffIsoDays('2026-06-01', '2026-06-15')).toBe(14);
    expect(addIsoDays('2026-06-28', 5)).toBe('2026-07-03');

    const ws = createSeedWorkspace();
    const roadmap = ws.datasheets[0]!;
    const timeline = computeGanttTimeline(roadmap, roadmap.records, 'en', '2026-06-24');

    expect(timeline.items).toHaveLength(7);
    expect(timeline.totalDays).toBeGreaterThanOrEqual(55);
    expect(timeline.todayOffset).not.toBeNull();
    const firstBar = timeline.items.find((i) => i.recordId === 'rec-rm-1')!;
    expect(firstBar.durationDays).toBe(14);
    expect(firstBar.progressPct).toBe(100);

    // Shift rec-rm-1 by +3 days and extend end by +2 days
    const nudged = nudgeRecordSchedule(roadmap, 'rec-rm-1', { shiftDays: 3, extendEndDays: 2 });
    const updatedRec = nudged.records.find((r) => r.id === 'rec-rm-1')!;
    expect(updatedRec.cells['f-start']).toBe('2026-06-04');
    expect(updatedRec.cells['f-end']).toBe('2026-06-19');
  });

  it('roundtrips CSV export/import, Workspace JSON export/import, and localStorage persistence', () => {
    const ws = createSeedWorkspace();
    const roadmap = ws.datasheets[0]!;

    // Add a record containing commas and quotes to verify RFC 4180 CSV escaping
    const withSpecial = addRecordToDatasheet(roadmap, {
      Milestone: 'Launch "Alpha, v1" Release',
      Stage: 'In Progress',
      Priority: 'P0',
      Owner: 'Alice, PM',
      Done: 5,
      Total: 10,
      Budget: 15000,
      Impact: 5,
      Start: '2026-07-01',
      End: '2026-07-15',
      Verified: true,
    }).datasheet;

    const csv = exportDatasheetToCsv(withSpecial, ws.datasheets);
    expect(csv).toContain('"Launch ""Alpha, v1"" Release"');
    expect(csv).toContain('"Alice, PM"');

    const emptySheet = { ...roadmap, records: [] };
    const imported = importCsvIntoDatasheet(emptySheet, csv);
    expect(imported.importedCount).toBe(withSpecial.records.length);
    const restoredSpecial = imported.datasheet.records.at(-1)!;
    expect(restoredSpecial.cells['f-title']).toBe('Launch "Alpha, v1" Release');
    expect(restoredSpecial.cells['f-owner']).toBe('Alice, PM');
    expect(restoredSpecial.cells['f-budget']).toBe(15000);
    expect(restoredSpecial.cells['f-shipped']).toBe(true);

    // Workspace JSON & localStorage roundtrip
    const modifiedWs = {
      ...ws,
      datasheets: ws.datasheets.map((d) =>
        d.id === roadmap.id ? updateDatasheetCell(d, 'rec-rm-1', 'f-owner', 'Updated Owner') : d,
      ),
    };
    const json = exportWorkspaceToJson(modifiedWs);
    const restoredWs = importWorkspaceFromJson(json);
    expect(restoredWs).not.toBeNull();
    expect(restoredWs?.datasheets[0]?.records[0]?.cells['f-owner']).toBe('Updated Owner');

    saveWorkspace(modifiedWs);
    const fromStorage = loadWorkspace();
    expect(fromStorage.datasheets[0]?.records[0]?.cells['f-owner']).toBe('Updated Owner');
  });
});
