import { usePathname } from '@farm.js/core/navigation';

import { PaneIcon } from '../chat/PaneIcon';
import { PaneModuleMenu } from '../chat/PaneModuleMenu';
import { copyCourseLink } from '../chat/paneDom';
import { ExpandedBackLink } from './ExpandedBackLink';
import { ExpandedChatToggle } from './ExpandedChatToggle';

import type { ShellCourse } from '../platform/model';
import type { BackToChatLink, CourseChatState } from '../types';

interface ExpandedHeaderProps {
  course: ShellCourse;
  moduleIndex: number | null;
  backLink: BackToChatLink;
  chat: CourseChatState;
  isChatOpen: boolean;
  hasUnseen: boolean;
  onToggleChat: () => void;
  onSelectModule: (index: number) => void;
}

function readModuleMenuLabel(moduleIndex: number | null, moduleCount: number): string {
  return moduleIndex === null ? 'Modules' : `Module ${moduleIndex + 1} of ${moduleCount}`;
}

export const ExpandedHeader = ({
  course,
  moduleIndex,
  backLink,
  chat,
  isChatOpen,
  hasUnseen,
  onToggleChat,
  onSelectModule
}: ExpandedHeaderProps) => {
  const pathname = usePathname();
  return (
    <header className="xwin-head">
      <ExpandedBackLink {...backLink} />
      <p className="xwin-title">{course.title}</p>
      <div className="xwin-module-menu">
        <PaneModuleMenu
          modules={course.modules}
          index={moduleIndex ?? 0}
          label={readModuleMenuLabel(moduleIndex, course.modules.length)}
          className="cpane-count-menu"
          onSelect={onSelectModule}
        />
      </div>
      <div className="xwin-actions">
        <button
          className="cpane-button"
          type="button"
          aria-label="Copy a link to this page"
          title="Share"
          onClick={() => copyCourseLink(pathname)}
        >
          <PaneIcon name="share" />
        </button>
        <ExpandedChatToggle chat={chat} isChatOpen={isChatOpen} hasUnseen={hasUnseen} onToggle={onToggleChat} />
      </div>
    </header>
  );
};
