import { ChartToolCard } from './ChartToolCard';
import { ChatText } from './ChatText';
import { ChatToolNote } from './ChatToolNote';
import { CourseEditToolCard } from './CourseEditToolCard';
import { CourseRequestToolCard } from './CourseRequestToolCard';
import { CoursesToolCard } from './CoursesToolCard';
import { DiagramToolCard } from './DiagramToolCard';
import { ExplainBackGradeCard } from './ExplainBackGradeCard';
import { ExplainBackPromptCard } from './ExplainBackPromptCard';
import { QuizReviewCard } from './QuizReviewCard';
import { SubCourseLine } from './SubCourseLine';
import { SubCourseToolCard } from './SubCourseToolCard';

export const ASSISTANT_PARTS = {
  Text: ChatText,
  tools: {
    by_name: {
      create_course_request: CourseRequestToolCard,
      show_courses: CoursesToolCard,
      draw_diagram: DiagramToolCard,
      draw_chart: ChartToolCard,
      quiz_review: QuizReviewCard,
      explain_back: ExplainBackPromptCard,
      explain_back_grade: ExplainBackGradeCard,
      read_module: ChatToolNote,
      search_course: ChatToolNote,
      rewrite_section: CourseEditToolCard,
      add_example: CourseEditToolCard,
      fix_code_sample: CourseEditToolCard,
      fix_quiz_question: CourseEditToolCard,
      add_term: CourseEditToolCard,
      start_sub_course: SubCourseToolCard
    }
  },
  data: { by_name: { 'sub-course': SubCourseLine } }
};
