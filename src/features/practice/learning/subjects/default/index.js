// Default subject module (English & general subjects)
export const defaultSubjectModule = {
  id: 'default',
  label: 'Mặc định',
  aliases: [],
  accentColor: 'indigo',
  modes: [
    { key: 'learn', label: 'Chế độ Học', icon: 'BookOpen' },
    { key: 'practice', label: 'Chế độ Thực hành', icon: 'Dumbbell' },
  ],
  formatPlainSegment: null,
  gradeTextAnswer: null,
  extraTheoryBlocks: {},
  extraQuestionTypes: {},
  questionTypeLabels: {},
  ToolbarLabel: null,
  ToolkitDrawer: null,
  defaultToolkitTab: null,
  InputAssistBar: null,
  adaptLegacyRecord: null,
};
