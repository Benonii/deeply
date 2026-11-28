import { CourseCardSkeleton } from './CourseCardSkeleton';

export const ChatLoading = () => (
  <div className="chat-column chat-loading">
    <CourseCardSkeleton />
    <CourseCardSkeleton />
  </div>
);
