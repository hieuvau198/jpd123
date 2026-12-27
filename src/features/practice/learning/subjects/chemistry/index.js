import { formatChemPlainSegment } from './formatters/chemTextFormatter';
import { matchesChemAnswer } from './grading/chemGrader';
import ChemToolkitDrawer from './tools/ChemToolkitDrawer';
import ChemQuickKeyBar from './components/ChemQuickKeyBar';
import ReactionListBlock from './blocks/ReactionListBlock';
import WorkedExampleBlock from './blocks/WorkedExampleBlock';
import ReactionChainBlock from './blocks/ReactionChainBlock';
import ChemDiagramBlock from './blocks/ChemDiagramBlock';
import BalanceEquationQuestion, {
  canSubmitBalanceEquation,
  gradeBalanceEquation,
} from './questions/BalanceEquationQuestion';
import ReactionCompleteQuestion, {
  canSubmitReactionComplete,
  gradeReactionComplete,
} from './questions/ReactionCompleteQuestion';
import ReactionMatchQuestion, {
  canSubmitReactionMatch,
  gradeReactionMatch,
} from './questions/ReactionMatchQuestion';
import ReactionOrderQuestion, {
  canSubmitReactionOrder,
  gradeReactionOrder,
} from './questions/ReactionOrderQuestion';
import { adaptChemReactionToLesson } from './adapters/legacyChemAdapter';

export const chemistrySubjectModule = {
  id: 'chemistry',
  label: 'Hóa học',
  aliases: ['hoa', 'hoa hoc', 'chemistry', 'chem', 'chem_reaction', 'chemreaction'],
  accentColor: 'cyan',
  modes: [
    { key: 'learn', label: 'Chế độ Học', icon: 'BookOpen' },
    { key: 'practice', label: 'Chế độ Thực hành', icon: 'Dumbbell' },
  ],
  formatPlainSegment: formatChemPlainSegment,
  gradeTextAnswer: matchesChemAnswer,
  extraTheoryBlocks: {
    reaction_list: ReactionListBlock,
    worked_example: WorkedExampleBlock,
    reaction_chain: ReactionChainBlock,
    chem_diagram: ChemDiagramBlock,
  },
  extraQuestionTypes: {
    balance_equation: {
      label: 'Cân bằng PTHH',
      Component: BalanceEquationQuestion,
      canSubmit: canSubmitBalanceEquation,
      grade: gradeBalanceEquation,
    },
    reaction_complete: {
      label: 'Hoàn thành phản ứng',
      Component: ReactionCompleteQuestion,
      canSubmit: canSubmitReactionComplete,
      grade: gradeReactionComplete,
    },
    reaction_match: {
      label: 'Ghép cặp Hóa học',
      Component: ReactionMatchQuestion,
      canSubmit: canSubmitReactionMatch,
      grade: gradeReactionMatch,
    },
    reaction_order: {
      label: 'Sắp xếp PTHH',
      Component: ReactionOrderQuestion,
      canSubmit: canSubmitReactionOrder,
      grade: gradeReactionOrder,
    },
  },
  ToolbarLabel: 'Tra cứu',
  ToolkitDrawer: ChemToolkitDrawer,
  defaultToolkitTab: 'periodic',
  InputAssistBar: ChemQuickKeyBar,
  adaptLegacyRecord: adaptChemReactionToLesson,
};
