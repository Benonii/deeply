import { ChatComposerSkeleton } from './ChatComposerSkeleton';
import { ChatWelcome } from './ChatWelcome';
import { HomeRecentCoursesSkeleton } from './HomeRecentCoursesSkeleton';

export const HomeLoading = () => (
  <div className="chat" aria-busy="true">
    <div className="chat-viewport">
      <div className="chat-column">
        <ChatWelcome />
      </div>
    </div>
    <div className="chat-dock">
      <div className="chat-column">
        <ChatComposerSkeleton />
        <HomeRecentCoursesSkeleton />
      </div>
    </div>
  </div>
);
