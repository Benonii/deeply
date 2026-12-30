import { CourseColorPicker } from './CourseColorPicker';
import { CourseMarkdownExport } from './CourseMarkdownExport';

import type { ShellCourse } from '../platform/model';

interface CourseMenuFooterProps {
  course: ShellCourse;
}

export const CourseMenuFooter = ({ course }: CourseMenuFooterProps) => (
  <>
    <CourseColorPicker course={course} />
    <CourseMarkdownExport course={course} />
  </>
);
