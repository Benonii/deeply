import { useState } from 'react';

import { writeCourseMarkdown } from '../../convex/lib/courseMarkdown';
import { readGeneratedCourseSlug } from '../../convex/player/courseSource';
import { PaneIcon } from './PaneIcon';

import type { ShellCourse } from '../platform/model';

interface CourseMarkdownExportProps {
  course: ShellCourse;
}

function downloadMarkdownFile(fileName: string, markdown: string) {
  const fileURL = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = fileURL;
  link.download = fileName;
  link.click();
  setTimeout(() => URL.revokeObjectURL(fileURL), 0);
}

export const CourseMarkdownExport = ({ course }: CourseMarkdownExportProps) => {
  const [exportError, setExportError] = useState<string | null>(null);
  const exportCourse = () => {
    setExportError(null);
    try {
      downloadMarkdownFile(`${readGeneratedCourseSlug(course.id) ?? course.id}.md`, writeCourseMarkdown(course));
    } catch (error) {
      setExportError(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <>
      <button className="cpane-menu-item" type="button" role="menuitem" onClick={exportCourse}>
        <PaneIcon name="download" />
        <span className="cpane-menu-title">Export as Markdown</span>
      </button>
      {exportError && (
        <span className="course-color-error" role="alert">
          {`Couldn't export this course. ${exportError}`}
        </span>
      )}
    </>
  );
};
