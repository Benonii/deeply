import { PaneCourseLinks } from './PaneCourseLinks';
import { PaneIcon } from './PaneIcon';
import { PaneModuleMenu } from './PaneModuleMenu';
import { PaneModuleSteps } from './PaneModuleSteps';
import { readExpandedModulePath } from './paneParams';

import type { ShellCourse } from '../platform/model';

interface CoursePaneHeaderProps {
  course: ShellCourse;
  index: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

export const CoursePaneHeader = ({ course, index, onSelect, onClose }: CoursePaneHeaderProps) => {
  const expandedPath = readExpandedModulePath(course.base, course.modules[index]?.id ?? '');
  return (
    <header className="cpane-head">
      <PaneModuleMenu
        modules={course.modules}
        index={index}
        label={course.title}
        className="cpane-title"
        onSelect={onSelect}
      />
      <PaneModuleSteps
        index={index}
        moduleCount={course.modules.length}
        label={
          <span className="cpane-count">
            Module {index + 1} of {course.modules.length}
          </span>
        }
        onSelect={onSelect}
      />
      <div className="cpane-actions">
        <PaneCourseLinks expandedPath={expandedPath} />
        <button className="cpane-button" type="button" aria-label="Close the course" title="Close" onClick={onClose}>
          <PaneIcon name="close" />
        </button>
      </div>
    </header>
  );
};
