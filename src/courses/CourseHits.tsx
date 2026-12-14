import { Link } from '@farm.js/core/client';

import { CourseMark, readCourseColorStyle } from '../chat/CourseMark';
import { splitSnippet } from './courseList';

import type { ChatListRow } from '../../convex/lib/types';
import type { CourseRowHit } from '../../convex/courseSearch/types';

interface CourseHitsProps {
  hits: CourseRowHit[];
  searchText: string;
  rowsByID: ReadonlyMap<string, ChatListRow>;
}

function readHitPlace(hit: CourseRowHit): string {
  if (hit.moduleNumber === undefined) return hit.courseTitle;
  const moduleName = hit.moduleTitle ? `Module ${hit.moduleNumber}: ${hit.moduleTitle}` : `Module ${hit.moduleNumber}`;
  return hit.courseTitle ? `${hit.courseTitle}, ${moduleName}` : moduleName;
}

function readHitKey(hit: CourseRowHit): string {
  return `${hit.courseId}:${hit.moduleId ?? ''}:${hit.sectionId ?? ''}:${hit.kind}:${hit.title}`;
}

export const CourseHits = ({ hits, searchText, rowsByID }: CourseHitsProps) => (
  <section className="courses-hits" aria-label="Inside your courses">
    <h2 className="courses-section-title">Inside your courses</h2>
    <ul className="courses-list">
      {hits.map((hit) => {
        const courseRow = hit.courseChatId ? rowsByID.get(hit.courseChatId) : undefined;
        const course = courseRow?.course ?? null;
        return (
          <li key={readHitKey(hit)} className="course-row course-hit" style={readCourseColorStyle(course)}>
            <Link className="course-row-link" href={hit.link ?? '/courses'}>
              <CourseMark title={hit.courseTitle} course={course} />
              <span className="course-row-main">
                <span className="course-row-title">{hit.title}</span>
                <span className="course-hit-snippet">
                  {splitSnippet(hit.snippet, searchText).map((part, partIndex) =>
                    part.isMatch ? (
                      <mark key={`${partIndex}-${part.text}`}>{part.text}</mark>
                    ) : (
                      <span key={`${partIndex}-${part.text}`}>{part.text}</span>
                    )
                  )}
                </span>
                <span className="course-row-subtitle">{readHitPlace(hit)}</span>
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  </section>
);
