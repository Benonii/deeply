import { useState } from 'react';

import { writeCourseMarkdown } from '../../convex/lib/courseMarkdown';
import { readGeneratedCourseSlug } from '../../convex/player/courseSource';
import { askPhoneApp, isPhoneApp } from '../lib/phoneApp';
import { PaneIcon } from './PaneIcon';

import type { ShellCourse } from '../platform/model';

const OBJECT_URL_LIFETIME_MS = 60_000;

interface CourseMarkdownExportProps {
  course: ShellCourse;
}

function downloadMarkdownFile(fileName: string, markdown: string) {
  if (isPhoneApp()) return askPhoneApp({ action: 'save-text', fileName, text: markdown });
  const fileURL = URL.createObjectURL(new Blob([markdown], { type: 'text/markdown;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = fileURL;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(fileURL), OBJECT_URL_LIFETIME_MS);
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
