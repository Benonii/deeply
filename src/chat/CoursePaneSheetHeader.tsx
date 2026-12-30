import { PanelRightClose, PanelRightOpen } from 'lucide-react';

import { useShortcutLabel } from '../lib/shortcutHooks';
import { PaneCourseLinks } from './PaneCourseLinks';
import { PaneIcon } from './PaneIcon';
import { PaneModuleMenu } from './PaneModuleMenu';
import { PaneModuleSteps } from './PaneModuleSteps';
import { PaneResources } from './PaneResources';
import { usePaneControl } from './paneControl';
import { readExpandedModulePath } from './paneParams';
import { CourseMenuFooter } from './CourseMenuFooter';

import type { ShellCourse } from '../platform/model';

interface CoursePaneSheetHeaderProps {
  course: ShellCourse;
  index: number;
  onSelect: (index: number) => void;
  onClose: () => void;
}

export const CoursePaneSheetHeader = ({ course, index, onSelect, onClose }: CoursePaneSheetHeaderProps) => {
  const expandedPath = readExpandedModulePath(course.base, course.modules[index]?.id ?? '');
  const { isChatDocked, toggleChatDock } = usePaneControl();
  const chatKeys = useShortcutLabel('toggle-chat');
  return (
    <header className="cpane-head cpane-head-sheet">
      <button className="cpane-button" type="button" aria-label="Close the course" title="Close" onClick={onClose}>
        <PaneIcon name="close" />
      </button>
      <PaneModuleSteps
        index={index}
        moduleCount={course.modules.length}
        label={
          <PaneModuleMenu
            modules={course.modules}
            index={index}
            label={course.isBrief ? 'Brief' : `Module ${index + 1} of ${course.modules.length}`}
            className="cpane-count cpane-count-menu"
            onSelect={onSelect}
            footer={<CourseMenuFooter course={course} />}
          />
        }
        onSelect={onSelect}
      />
      <span className="cpane-sheet-title">{course.title}</span>
      <div className="cpane-actions">
        <PaneResources modules={course.modules} />
        <button
          className="cpane-button cpane-chat-toggle"
          type="button"
          aria-label={isChatDocked ? 'Hide the chat' : 'Show the chat'}
          aria-pressed={isChatDocked}
          title={`${isChatDocked ? 'Hide the chat' : 'Show the chat'} (${chatKeys})`}
          data-shortcut-id="toggle-chat"
          onClick={toggleChatDock}
        >
          {isChatDocked ? (
            <PanelRightClose className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />
          ) : (
            <PanelRightOpen className="cpane-icon" size={16} strokeWidth={1.75} aria-hidden />
          )}
        </button>
        <PaneCourseLinks expandedPath={expandedPath} />
      </div>
    </header>
  );
};
