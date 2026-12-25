import { ArrowRight, Check, GraduationCap, MessageSquareQuote, Sparkles } from 'lucide-react';

import { useProgress } from '../engine/progress';
import { useCourseIcon } from './chatHooks';
import { usePaneControl } from './paneControl';
import { usePaneCourse } from './paneHooks';
import { formatPaneModuleParameter } from './paneParams';

import type { ChatListRow } from '../../convex/lib/types';

interface ChatCourseBriefProps {
  row: ChatListRow;
}

const HOURS_ROUNDING = 10;
const MINUTES_PER_HOUR = 60;

function formatCourseLength(totalMinutes: number): string {
  if (totalMinutes < MINUTES_PER_HOUR) return `${totalMinutes} min`;
  const hours = Math.round((totalMinutes / MINUTES_PER_HOUR) * HOURS_ROUNDING) / HOURS_ROUNDING;
  return `about ${hours} ${hours === 1 ? 'hour' : 'hours'}`;
}

export const ChatCourseBrief = ({ row }: ChatCourseBriefProps) => {
  const course = usePaneCourse(row);
  const { progress } = useProgress(course?.id);
  const { openPane } = usePaneControl();
  const CourseIcon = useCourseIcon(row, course?.title ?? '') ?? GraduationCap;
  if (!course) return null;
  const readyModules = course.modules.filter((courseModule) => courseModule.status === 'ready');
  const totalMinutes = course.modules.reduce((sum, courseModule) => sum + courseModule.minutes, 0);
  const nextModule = readyModules.find((courseModule) => !progress.done[courseModule.id]) ?? readyModules[0];
  const hasStarted = Object.keys(progress.done).length > 0;
  const openModule = (moduleId: string) => {
    const moduleIndex = course.modules.findIndex((courseModule) => courseModule.id === moduleId);
    openPane(formatPaneModuleParameter(Math.max(0, moduleIndex)));
  };
  return (
    <section className="cbrief" aria-label="Course brief">
      <p className="cbrief-eyebrow">
        {course.isBrief ? 'Brief' : `${course.modules.length} ${course.modules.length === 1 ? 'module' : 'modules'}`} ·{' '}
        {formatCourseLength(totalMinutes)}
      </p>
      <h1 className="cbrief-title">{course.title}</h1>
      {course.tagline && <p className="cbrief-tagline">{course.tagline}</p>}
      {course.summary && <p className="cbrief-summary">{course.summary}</p>}
      {nextModule && (
        <button className="btn primary cbrief-start" type="button" onClick={() => openModule(nextModule.id)}>
          <span>{course.isBrief ? 'Read the brief' : `${hasStarted ? 'Continue' : 'Start'}: ${nextModule.title}`}</span>
          <ArrowRight size={16} aria-hidden />
        </button>
      )}
      <ul className="cbrief-howto">
        <li>
          <CourseIcon size={16} aria-hidden />
          <span>
            {course.isBrief
              ? 'The brief opens beside this chat. Use the cap in the header to open it again.'
              : 'The course opens beside this chat. Use the cap in the header to open it again, and the arrows in its header to move between modules.'}
          </span>
        </li>
        <li>
          <MessageSquareQuote size={16} aria-hidden />
          <span>
            Ask here at any time. Select text in the course to quote it, and the chat knows which section you are
            reading.
          </span>
        </li>
        <li>
          <Sparkles size={16} aria-hidden />
          <span>
            Stuck on a block? <b>Simplify</b> rewrites it in plainer words. Step through each diagram and answer the
            quick checks before reading on.
          </span>
        </li>
      </ul>
      {!course.isBrief && (
        <ol className="cbrief-modules">
          {course.modules.map((courseModule) => {
            const isReady = courseModule.status === 'ready';
            const isDone = Boolean(progress.done[courseModule.id]);
            return (
              <li key={courseModule.id}>
                <button
                  className={`cbrief-module ${isDone ? 'is-done' : ''}`}
                  type="button"
                  disabled={!isReady}
                  onClick={() => openModule(courseModule.id)}
                >
                  <span className="cbrief-module-number">{String(courseModule.n).padStart(2, '0')}</span>
                  <span className="cbrief-module-body">
                    <span className="cbrief-module-title">{courseModule.title}</span>
                    <span className="cbrief-module-meta">
                      {isReady ? `${courseModule.minutes} min` : 'Being written'}
                    </span>
                  </span>
                  {isDone ? (
                    <Check className="cbrief-module-state" size={16} role="img" aria-label="Done" />
                  ) : (
                    <ArrowRight className="cbrief-module-state" size={16} aria-hidden />
                  )}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
};
