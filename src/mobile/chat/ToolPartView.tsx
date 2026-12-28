import { ErrorBoundary } from '../../platform/ErrorBoundary';
import { readToolNote } from '../../chat/toolNotes';
import { CardNote } from './cards/CardNote';
import { ChartCard } from './cards/ChartCard';
import { CourseEditCard } from './cards/CourseEditCard';
import { CourseRequestCard, CoursesCard } from './cards/CourseCards';
import { DiagramCard, TableCard } from './cards/DrawnCards';
import { ExplainBackGradeCard, ExplainBackPromptCard, QuizReviewCard } from './cards/LearningCards';
import { OfferCourseCard } from './cards/OfferCourseCard';
import { OfferNewChatCard } from './cards/OfferNewChatCard';
import { SubCourseCard } from './cards/SubCourseCard';

import type { ComponentType } from 'react';
import type { ToolCardProps, ToolPart } from '../types';

const TOOL_PREFIX = 'tool-';

const FAILED_STEP_NOTE = "This step didn't finish.";

const FAILED_EDIT_NOTE = 'The edit did not go through, so the course is unchanged.';

const UNSHOWN_CARD_NOTE = "This card can't be shown.";

const ToolNoteCard = ({ toolName, output }: ToolCardProps<unknown>) => (
  <CardNote text={readToolNote(toolName, output !== undefined)} />
);

const TOOL_CARDS: Record<string, ComponentType<ToolCardProps<never>>> = {
  create_course_request: CourseRequestCard,
  make_brief: CourseRequestCard,
  show_courses: CoursesCard,
  draw_diagram: DiagramCard,
  draw_chart: ChartCard,
  draw_table: TableCard,
  quiz_review: QuizReviewCard,
  explain_back: ExplainBackPromptCard,
  explain_back_grade: ExplainBackGradeCard,
  read_module: ToolNoteCard,
  search_course: ToolNoteCard,
  search_my_courses: ToolNoteCard,
  web_search: ToolNoteCard,
  rewrite_section: CourseEditCard,
  split_section: CourseEditCard,
  add_example: CourseEditCard,
  fix_code_sample: CourseEditCard,
  fix_quiz_question: CourseEditCard,
  add_term: CourseEditCard,
  start_sub_course: SubCourseCard,
  offer_course: OfferCourseCard,
  offer_new_chat: OfferNewChatCard
};

export function isToolPart(part: { type: string }): part is ToolPart {
  return part.type.startsWith(TOOL_PREFIX);
}

interface ToolPartViewProps {
  part: ToolPart;
}

export const ToolPartView = ({ part }: ToolPartViewProps) => {
  const toolName = part.type.slice(TOOL_PREFIX.length);
  const ToolCard = TOOL_CARDS[toolName];
  if (!ToolCard) return null;
  if (part.state === 'output-error')
    return <CardNote text={ToolCard === CourseEditCard ? FAILED_EDIT_NOTE : FAILED_STEP_NOTE} />;
  return (
    <ErrorBoundary fallback={<CardNote text={UNSHOWN_CARD_NOTE} />}>
      <ToolCard toolCallId={part.toolCallId} toolName={toolName} input={part.input} output={part.output as undefined} />
    </ErrorBoundary>
  );
};
