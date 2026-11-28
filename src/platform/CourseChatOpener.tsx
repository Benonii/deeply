import { useOpenCourseChat } from '../lib/hooks';

import type { CourseChatOpening } from '../../convex/lib/types';

export const CourseChatOpener = (opening: CourseChatOpening) => {
  useOpenCourseChat(opening);
  return null;
};
