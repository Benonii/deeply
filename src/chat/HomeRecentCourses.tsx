import { Link } from '@farm.js/core/client';

import { CourseMark, readCourseColorStyle } from './CourseMark';
import { CourseProgressRing } from './CourseProgressRing';
import { HomeRecentCoursesSkeleton } from './HomeRecentCoursesSkeleton';
import { useChatRows } from './chatHooks';
import { listRecentCourseRows, readChatRowProgress } from './chatRows';
import { readChatSpotPath } from './chatSpots';

const SPACE_CARD_KEYS = ['first', 'second', 'third'];

export const HomeRecentCoursesSpace = () => (
  <div className="chat-home-recent" aria-hidden>
    <p className="chat-section-head">Jump back in</p>
    <div className="chat-home-recent-cards">
      {SPACE_CARD_KEYS.map((cardKey) => (
        <span key={cardKey} className="chat-home-card chat-item">
          <span className="chat-item-mark" />
          <span className="chat-home-card-title">&nbsp;</span>
        </span>
      ))}
    </div>
  </div>
);

export const HomeRecentCourses = () => {
  const { rows } = useChatRows();
  if (rows === undefined) return <HomeRecentCoursesSkeleton />;
  const recentCourseRows = listRecentCourseRows(rows);
  if (recentCourseRows.length === 0) return <HomeRecentCoursesSpace />;
  return (
    <section className="chat-home-recent" aria-labelledby="chat-home-recent-head">
      <h2 id="chat-home-recent-head" className="chat-section-head">
        Jump back in
      </h2>
      <div className="chat-home-recent-cards">
        {recentCourseRows.map((row) => {
          const percent = row.course ? readChatRowProgress(row.course).percent : null;
          return (
            <Link
              key={String(row.id)}
              href={readChatSpotPath(String(row.id))}
              className="chat-home-card chat-item"
              style={readCourseColorStyle(row.course)}
            >
              <CourseMark title={row.title} course={row.course} />
              <span className="chat-home-card-title">{row.title}</span>
              {percent !== null && (
                <span className="chat-home-card-progress">
                  <CourseProgressRing percent={percent} />
                  {percent}%
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </section>
  );
};
