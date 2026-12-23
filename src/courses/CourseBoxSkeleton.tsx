export const CourseBoxSkeleton = () => (
  <li className="course-row is-course is-skeleton" aria-hidden>
    <span className="course-row-link">
      <span className="chat-item-mark skel-fill" />
      <span className="course-row-main">
        <span className="skel skel-text course-skeleton-title" />
        <span className="skel skel-text course-skeleton-subtitle" />
      </span>
      <span className="skel skel-text course-skeleton-opened" />
      <span className="course-row-progress">
        <span className="skel-fill course-skeleton-ring" />
      </span>
    </span>
  </li>
);
