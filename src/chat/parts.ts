import { ChartToolCard } from './ChartToolCard';
import { ChatText } from './ChatText';
import { ChatToolNote } from './ChatToolNote';
import { CourseEditToolCard } from './CourseEditToolCard';
import { CourseRequestToolCard } from './CourseRequestToolCard';
import { CoursesToolCard } from './CoursesToolCard';
import { DiagramToolCard } from './DiagramToolCard';
import { ExplainBackGradeCard } from './ExplainBackGradeCard';
import { ExplainBackPromptCard } from './ExplainBackPromptCard';
import { OfferCourseToolCard } from './OfferCourseToolCard';
import { OfferNewChatToolCard } from './OfferNewChatToolCard';
import { QuizReviewCard } from './QuizReviewCard';
import { SubCourseLine } from './SubCourseLine';
import { SubCourseToolCard } from './SubCourseToolCard';
import { TableToolCard } from './TableToolCard';
import { guardToolCard } from './ToolCardGuard';

const guardedEditCard = guardToolCard(CourseEditToolCard, 'The edit did not go through, so the course is unchanged.');

export const ASSISTANT_PARTS = {
  Text: ChatText,
  tools: {
    by_name: {
      create_course_request: guardToolCard(CourseRequestToolCard),
      make_brief: guardToolCard(CourseRequestToolCard),
      show_courses: guardToolCard(CoursesToolCard),
      draw_diagram: guardToolCard(DiagramToolCard),
      draw_chart: guardToolCard(ChartToolCard),
      draw_table: guardToolCard(TableToolCard),
      quiz_review: guardToolCard(QuizReviewCard),
      explain_back: guardToolCard(ExplainBackPromptCard),
      explain_back_grade: guardToolCard(ExplainBackGradeCard),
      read_module: guardToolCard(ChatToolNote),
      search_course: guardToolCard(ChatToolNote),
      search_my_courses: guardToolCard(ChatToolNote),
      web_search: guardToolCard(ChatToolNote),
      rewrite_section: guardedEditCard,
      split_section: guardedEditCard,
      add_example: guardedEditCard,
      fix_code_sample: guardedEditCard,
      fix_quiz_question: guardedEditCard,
      add_term: guardedEditCard,
      start_sub_course: guardToolCard(SubCourseToolCard),
      offer_course: guardToolCard(OfferCourseToolCard),
      offer_new_chat: guardToolCard(OfferNewChatToolCard)
    }
  },
  data: { by_name: { 'sub-course': SubCourseLine } }
};
