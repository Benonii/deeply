import { useCourseChat } from '../lib/hooks';
import { ExpandedWindow } from './ExpandedWindow';
import { useChatDrawerParameter, useChatDrawerSeen } from './expandedHooks';

import type { CourseChatOpening } from '../../convex/lib/types';
import type { ShellCourse } from '../platform/model';
import type { CourseSection } from '../types';

interface ConnectedExpandedWindowProps {
  course: ShellCourse;
  section: CourseSection | undefined;
  opening: CourseChatOpening;
}

export const ConnectedExpandedWindow = ({ course, section, opening }: ConnectedExpandedWindowProps) => {
  const chat = useCourseChat(opening);
  const { isOpen } = useChatDrawerParameter();
  const chatId = chat.kind === 'found' ? chat.chatId : null;
  const { hasUnseen, threadVersion } = useChatDrawerSeen(chatId, isOpen && chatId !== null);
  return <ExpandedWindow course={course} routeSection={section} chatLink={{ chat, hasUnseen, threadVersion }} />;
};
