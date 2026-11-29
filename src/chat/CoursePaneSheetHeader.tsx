import { PaneCourseLinks } from './PaneCourseLinks';
import { PaneModuleMenu } from './PaneModuleMenu';
import { PaneModuleSteps } from './PaneModuleSteps';
import { readExpandedModulePath } from './paneParams';

import type { ShellCourse } from '../platform/model';

interface CoursePaneSheetHeaderProps {
  course: ShellCourse;
  index: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

export const CoursePaneSheetHeader = ({ course, index, onSelect, onClose }: CoursePaneSheetHeaderProps) => {
  const expandedPath = readExpandedModulePath(course.base, course.modules[index]?.id ?? '');
  return (
    <header className="cpane-head cpane-head-sheet">
      <PaneModuleSteps
        index={index}
        moduleCount={course.modules.length}
        label={
          <PaneModuleMenu
            modules={course.modules}
            index={index}
            label={`Module ${index + 1} of ${course.modules.length}`}
            className="cpane-count cpane-count-menu"
            onSelect={onSelect}
          />
        }
        onSelect={onSelect}
      />
      <span className="cpane-sheet-title">{course.title}</span>
      <div className="cpane-actions">
        <button className="btn ghost cpane-chat" type="button" onClick={onClose}>
          Chat
        </button>
        <PaneCourseLinks expandedPath={expandedPath} />
      </div>
    </header>
  );
};
