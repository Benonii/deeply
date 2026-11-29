import { ConnectedExpandedWindow } from '../expanded/ConnectedExpandedWindow';
import { ExpandedWindow } from '../expanded/ExpandedWindow';
import { useConvexClient } from './convexClient';

import type { CourseChatOpening } from '../../convex/lib/types';
import type { ShellCourse } from './model';
import type { CourseSection } from '../types';

interface CourseRoutesProps {
  course: ShellCourse;
  section: CourseSection | undefined;
  opening: CourseChatOpening;
}

const OFFLINE_CHAT_LINK = { chat: { kind: 'offline' }, hasUnseen: false, threadVersion: 0 } as const;

export const CourseRoutes = ({ course, section, opening }: CourseRoutesProps) => {
  const client = useConvexClient();
  if (!client) return <ExpandedWindow course={course} routeSection={section} chatLink={OFFLINE_CHAT_LINK} />;
  return <ConnectedExpandedWindow course={course} section={section} opening={opening} />;
};
