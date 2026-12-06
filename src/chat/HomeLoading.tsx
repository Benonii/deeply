import { PLACEHOLDER } from './ChatComposer';
import { ChatWelcome } from './ChatWelcome';
import { DisabledChatComposer } from './DisabledChatComposer';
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
        <DisabledChatComposer placeholder={PLACEHOLDER} />
        <HomeRecentCoursesSkeleton />
      </div>
    </div>
  </div>
);
