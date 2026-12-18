import type { AppLocale, FieldDefinition, FieldType, SelectOption, SummaryAggType } from './types';

export interface UiCopy {
  readonly appTitle: string;
  readonly workspaceHeader: string;
  readonly datasheetsLabel: string;
  readonly newDatasheet: string;
  readonly newRecord: string;
  readonly newField: string;
  readonly recordsUnit: string;
  readonly fieldsUnit: string;
  readonly viewGrid: string;
  readonly viewKanban: string;
  readonly viewGallery: string;
  readonly viewGantt: string;
  readonly searchPlaceholder: string;
  readonly filterBtn: string;
  readonly sortBtn: string;
  readonly groupBtn: string;
  readonly clearAll: string;
  readonly noGroup: string;
  readonly noSort: string;
  readonly noFilter: string;
  readonly portabilityBtn: string;
  readonly resetDemoBtn: string;
  readonly aiOpenBtn: string;
  readonly aiDrawerTitle: string;
  readonly aiModeRecords: string;
  readonly aiModeNewSheet: string;
  readonly aiBriefLabel: string;
  readonly aiSampleBtn: string;
  readonly aiInputPlaceholder: string;
  readonly aiGenerateBtn: string;
  readonly aiGenerating: string;
  readonly aiCancelBtn: string;
  readonly aiApplyRecordsBtn: string;
  readonly aiApplySheetBtn: string;
  readonly aiReadyRecordsTitle: string;
  readonly aiReadySheetTitle: string;
  readonly themeAuto: string;
  readonly themeLight: string;
  readonly themeDark: string;
  readonly addCardInStage: string;
  readonly movePrevStage: string;
  readonly moveNextStage: string;
  readonly ganttNoDates: string;
  readonly ganttShiftEarlier: string;
  readonly ganttShiftLater: string;
  readonly ganttExtend: string;
  readonly ganttToday: string;
  readonly ganttDaysUnit: string;
  readonly recordDetailTitle: string;
  readonly deleteRecord: string;
  readonly duplicateRecord: string;
  readonly closeLabel: string;
  readonly saveLabel: string;
  readonly addFieldTitle: string;
  readonly fieldNameEn: string;
  readonly fieldNameZh: string;
  readonly fieldTypeLabel: string;
  readonly formulaExprLabel: string;
  readonly selectOptionsLabel: string;
  readonly targetDatasheetLabel: string;
  readonly portabilityTitle: string;
  readonly exportCsvBtn: string;
  readonly exportJsonBtn: string;
  readonly importCsvBtn: string;
  readonly importJsonBtn: string;
  readonly pasteOrUploadHint: string;
  readonly emptyRecordsHint: string;
  readonly summaryLabel: string;
  readonly linkPickerEmpty: string;
}

export const UI_COPY: Record<AppLocale, UiCopy> = {
  zh: {
    appTitle: '维格表 APITable',
    workspaceHeader: '本地多维工作空间',
    datasheetsLabel: '数据表',
    newDatasheet: '新建数据表',
    newRecord: '新增记录',
    newField: '新增列',
    recordsUnit: '条记录',
    fieldsUnit: '个字段',
    viewGrid: '表格',
    viewKanban: '看板',
    viewGallery: '画册',
    viewGantt: '甘特图',
    searchPlaceholder: '搜索当前数据表记录…',
    filterBtn: '筛选',
    sortBtn: '排序',
    groupBtn: '分组',
    clearAll: '清除',
    noGroup: '不分组',
    noSort: '默认顺序',
    noFilter: '无筛选',
    portabilityBtn: '导入 / 导出',
    resetDemoBtn: '重置预置数据',
    aiOpenBtn: 'AI 架构师',
    aiDrawerTitle: 'AI 多维表架构师',
    aiModeRecords: '为当前表生成记录',
    aiModeNewSheet: '规划全新数据表',
    aiBriefLabel: '业务需求描述',
    aiSampleBtn: '填入示例需求',
    aiInputPlaceholder:
      '例如：为产品路线图生成 4 条 Q3 发布里程碑，包含负责人、优先级、起止日期与故事点…',
    aiGenerateBtn: '生成结构化方案',
    aiGenerating: '正在生成…',
    aiCancelBtn: '停止',
    aiApplyRecordsBtn: '一键插入记录到数据表',
    aiApplySheetBtn: '一键创建并切换数据表',
    aiReadyRecordsTitle: '结构化记录已就绪',
    aiReadySheetTitle: '全新多维表方案已就绪',
    themeAuto: '自动',
    themeLight: '浅色',
    themeDark: '深色',
    addCardInStage: '添加卡片',
    movePrevStage: '移至上一阶段',
    moveNextStage: '移至下一阶段',
    ganttNoDates: '当前数据表暂无包含开始/结束日期的记录，请在表格视图或详情中设置日期。',
    ganttShiftEarlier: '提前 3 天',
    ganttShiftLater: '顺延 3 天',
    ganttExtend: '延长 3 天',
    ganttToday: '今天',
    ganttDaysUnit: '天',
    recordDetailTitle: '记录详情',
    deleteRecord: '删除记录',
    duplicateRecord: '复制记录',
    closeLabel: '关闭',
    saveLabel: '保存',
    addFieldTitle: '新增字段列',
    fieldNameEn: '字段名称（英文）',
    fieldNameZh: '字段名称（中文）',
    fieldTypeLabel: '字段类型',
    formulaExprLabel: '公式表达式（支持 {字段名}、SUM、AVG、IF、ROUND）',
    selectOptionsLabel: '选项列表（逗号分隔）',
    targetDatasheetLabel: '关联目标数据表',
    portabilityTitle: 'CSV / JSON 本地导入导出',
    exportCsvBtn: '导出当前表 CSV',
    exportJsonBtn: '导出工作空间 JSON',
    importCsvBtn: '导入 CSV 到当前表',
    importJsonBtn: '导入工作空间 JSON',
    pasteOrUploadHint: '可直接上传文件，或粘贴 CSV / JSON 文本后导入。',
    emptyRecordsHint: '当前筛选条件下无匹配记录。',
    summaryLabel: '汇总',
    linkPickerEmpty: '未关联',
  },
  en: {
    appTitle: 'APITable',
    workspaceHeader: 'Local Multidimensional Space',
    datasheetsLabel: 'Datasheets',
    newDatasheet: 'New Datasheet',
    newRecord: 'Add Record',
    newField: 'Add Field',
    recordsUnit: 'records',
    fieldsUnit: 'fields',
    viewGrid: 'Grid',
    viewKanban: 'Kanban',
    viewGallery: 'Gallery',
    viewGantt: 'Gantt',
    searchPlaceholder: 'Search records in datasheet…',
    filterBtn: 'Filter',
    sortBtn: 'Sort',
    groupBtn: 'Group',
    clearAll: 'Clear',
    noGroup: 'No group',
    noSort: 'Default order',
    noFilter: 'No filter',
    portabilityBtn: 'Import / Export',
    resetDemoBtn: 'Reset Demo Data',
    aiOpenBtn: 'AI Architect',
    aiDrawerTitle: 'AI Datasheet Architect',
    aiModeRecords: 'Generate Records',
    aiModeNewSheet: 'New Datasheet Schema',
    aiBriefLabel: 'Workspace or Records Brief',
    aiSampleBtn: 'Load Sample Brief',
    aiInputPlaceholder:
      'e.g. Generate 4 Q3 launch milestones for Product Roadmap with owner, priority, dates, and story points…',
    aiGenerateBtn: 'Generate Structured Data',
    aiGenerating: 'Generating…',
    aiCancelBtn: 'Cancel',
    aiApplyRecordsBtn: 'Insert Records into Datasheet',
    aiApplySheetBtn: 'Create & Open New Datasheet',
    aiReadyRecordsTitle: 'Structured Records Ready',
    aiReadySheetTitle: 'New Datasheet Schema Ready',
    themeAuto: 'Auto',
    themeLight: 'Light',
    themeDark: 'Dark',
    addCardInStage: 'Add card',
    movePrevStage: 'Move to previous stage',
    moveNextStage: 'Move to next stage',
    ganttNoDates: 'No records with valid start/end dates in this datasheet yet.',
    ganttShiftEarlier: 'Shift -3d',
    ganttShiftLater: 'Shift +3d',
    ganttExtend: 'Duration +3d',
    ganttToday: 'Today',
    ganttDaysUnit: 'd',
    recordDetailTitle: 'Record Details',
    deleteRecord: 'Delete Record',
    duplicateRecord: 'Duplicate',
    closeLabel: 'Close',
    saveLabel: 'Save',
    addFieldTitle: 'Add Field Column',
    fieldNameEn: 'Field Name (EN)',
    fieldNameZh: 'Field Name (ZH)',
    fieldTypeLabel: 'Field Type',
    formulaExprLabel: 'Formula Expression (supports {Field}, SUM, AVG, IF, ROUND)',
    selectOptionsLabel: 'Options (comma-separated)',
    targetDatasheetLabel: 'Target Datasheet',
    portabilityTitle: 'CSV / JSON Import & Export',
    exportCsvBtn: 'Export Active CSV',
    exportJsonBtn: 'Export Workspace JSON',
    importCsvBtn: 'Import CSV into Active Sheet',
    importJsonBtn: 'Import Workspace JSON',
    pasteOrUploadHint: 'Upload a local file or paste CSV / JSON text below.',
    emptyRecordsHint: 'No records match the current filter.',
    summaryLabel: 'Summary',
    linkPickerEmpty: 'Unlinked',
  },
};

export const FIELD_TYPE_LABELS: Record<FieldType, { readonly en: string; readonly zh: string }> = {
  Text: { en: 'Text', zh: '单行文本' },
  Number: { en: 'Number', zh: '数字' },
  Currency: { en: 'Currency', zh: '货币' },
  SingleSelect: { en: 'Single Select', zh: '单选' },
  MultiSelect: { en: 'Multi Select', zh: '多选' },
  Rating: { en: 'Rating', zh: '评分' },
  Checkbox: { en: 'Checkbox', zh: '勾选' },
  Date: { en: 'Date', zh: '日期' },
  Link: { en: 'Link', zh: '关联表' },
  Formula: { en: 'Formula', zh: '公式' },
};

export const SUMMARY_AGG_LABELS: Record<
  SummaryAggType,
  { readonly en: string; readonly zh: string }
> = {
  none: { en: 'None', zh: '不统计' },
  count: { en: 'Count', zh: '计数' },
  filled: { en: 'Filled', zh: '已填' },
  sum: { en: 'Sum', zh: '求和' },
  avg: { en: 'Avg', zh: '均值' },
  min: { en: 'Min', zh: '最小' },
  max: { en: 'Max', zh: '最大' },
  checked_pct: { en: 'Checked %', zh: '勾选率' },
};

export function getFieldLabel(field: FieldDefinition, locale: AppLocale): string {
  return locale === 'zh' ? field.nameZh || field.name : field.name;
}

export function getOptionLabel(option: SelectOption, locale: AppLocale): string {
  return locale === 'zh' ? option.nameZh || option.name : option.name;
}
