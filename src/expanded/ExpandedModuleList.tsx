import { Link } from '@farm.js/core/client';

import { coursePages } from '../platform/CoursePages';
import { ExpandedModuleItem } from './ExpandedModuleItem';
import { useModuleProgress } from './expandedHooks';
import { readExpandedHref } from './expandedParams';

import type { ShellCourse } from '../platform/model';
import type { CourseSection } from '../types';

interface ExpandedModuleListProps {
  course: ShellCourse;
  section: CourseSection | undefined;
  isChatOpen: boolean;
}

export const ExpandedModuleList = ({ course, section, isChatOpen }: ExpandedModuleListProps) => {
  const progressByModule = useModuleProgress(course);
  const pages = coursePages(course);
  return (
    <nav className="xwin-toc" aria-label={`${course.title} modules`}>
      <Link
        prefetch={false}
        href={readExpandedHref(course.base, isChatOpen)}
        className="xwin-toc-item xwin-toc-home"
        aria-current={section ? undefined : 'page'}
      >
        <span className="xwin-toc-n" aria-hidden>
          ◇
        </span>
        <span className="xwin-toc-title">Overview</span>
      </Link>
      <h2 className="nav-label">Modules</h2>
      {course.modules.map((courseModule) => (
        <ExpandedModuleItem
          key={courseModule.id}
          courseModule={courseModule}
          href={`${course.base}/m/${courseModule.id}`}
          progress={progressByModule.get(courseModule.id) ?? 'new'}
          isCurrent={section?.kind === 'm' && section.id === courseModule.id}
          isChatOpen={isChatOpen}
        />
      ))}
      {pages.length > 0 && <h2 className="nav-label">Practice</h2>}
      {pages.map((page) => (
        <Link
          prefetch={false}
          key={page.id}
          href={readExpandedHref(`${course.base}/p/${page.id}`, isChatOpen)}
          className="xwin-toc-item"
          aria-current={section?.kind === 'p' && section.id === page.id ? 'page' : undefined}
        >
          <span className="xwin-toc-n" aria-hidden>
            ▸
          </span>
          <span className="xwin-toc-title">{page.label}</span>
          {page.badge && <span className="xwin-toc-state">{page.badge}</span>}
        </Link>
      ))}
    </nav>
  );
};
