import { PanelRightClose, PanelRightOpen } from 'lucide-react';

import { useChatRows } from './chatHooks';
import { readListedParent } from './chatTree';
import { readCourseIcon } from './courseIcons';
import { PaneCourseLinks } from './PaneCourseLinks';
import { PaneIcon } from './PaneIcon';
import { PaneModuleMenu } from './PaneModuleMenu';
import { PaneModuleSteps } from './PaneModuleSteps';
import { PaneResources } from './PaneResources';
import { usePaneControl } from './paneControl';
import { readExpandedModulePath } from './paneParams';
import { CourseColorPicker } from './CourseColorPicker';
import { readCourseMarkColor } from '../engine/theme';

import type { CSSProperties } from 'react';
import type { ShellCourse } from '../platform/model';

interface CoursePaneHeaderProps {
  course: ShellCourse;
  index: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

export const CoursePaneHeader = ({ course, index, onSelect, onClose }: CoursePaneHeaderProps) => {
  const expandedPath = readExpandedModulePath(course.base, course.modules[index]?.id ?? '');
  const { isChatDocked, toggleChatDock, activeRow } = usePaneControl();
  const { rowsByID } = useChatRows();
  const CourseIcon = readCourseIcon(course.title, readListedParent(activeRow, rowsByID)?.title);
  return (
    <header className="cpane-head">
      <span
        className="cpane-mark"
        style={{ '--course-color': readCourseMarkColor(course.brand.colors.accent) } as CSSProperties}
        aria-hidden
      >
        {CourseIcon ? <CourseIcon size={16} strokeWidth={1.75} /> : course.title.slice(0, 1)}
      </span>
      <PaneModuleMenu
        modules={course.modules}
        index={index}
        label={course.title}
        className="cpane-title"
        onSelect={onSelect}
        footer={<CourseColorPicker course={course} />}
      />
      {course.modules.length > 1 && (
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
      )}
      <div className="cpane-actions">
        <PaneResources modules={course.modules} />
        <button
          className="cpane-button"
          type="button"
          aria-label={isChatDocked ? 'Hide the chat' : 'Show the chat'}
          aria-pressed={isChatDocked}
          title={isChatDocked ? 'Hide the chat' : 'Show the chat'}
          onClick={toggleChatDock}
        >
          {isChatDocked ? (
            <PanelRightClose className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />
          ) : (
            <PanelRightOpen className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />
          )}
        </button>
        <PaneCourseLinks expandedPath={expandedPath} />
        {!isChatDocked && (
          <button className="cpane-button" type="button" aria-label="Close the course" title="Close" onClick={onClose}>
            <PaneIcon name="close" />
          </button>
        )}
      </div>
    </header>
  );
};
