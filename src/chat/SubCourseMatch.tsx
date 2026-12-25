import { Link } from '@farm.js/core/client';

import type { CoursePageHit } from '../../convex/courseSearch/types';

interface SubCourseMatchProps {
  match: CoursePageHit;
  onStartAnyway: () => void;
}

export const SubCourseMatch = ({ match, onStartAnyway }: SubCourseMatchProps) => (
  <div className="ccard subcourse-confirm">
    <p className="chat-note">
      <Link href={match.link}>{match.courseTitle}</Link> already mentions this
      {match.moduleNumber !== undefined && ` in module ${match.moduleNumber}, “${match.title}”`}.
    </p>
    <div className="subcourse-actions">
      <button className="btn ghost" type="button" onClick={onStartAnyway}>
        Offer a sub-course anyway
      </button>
    </div>
  </div>
);
