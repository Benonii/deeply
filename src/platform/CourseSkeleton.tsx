import { SkeletonText } from '../components/SkeletonText';
import { DEEPLY_BRAND } from '../engine/theme';
import { ExpandedBackLink } from '../expanded/ExpandedBackLink';
import { CourseHomeSkeleton } from './CourseHomeSkeleton';
import { CourseTocSkeleton } from './CourseTocSkeleton';
import { ModuleSkeleton } from './ModuleSkeleton';
import { Themed } from './Themed';
import '../chat/chat.css';
import '../chat/pane.css';
import '../expanded/expanded.css';

import type { CourseSection } from '../types';

interface CourseSkeletonProps {
  section?: CourseSection;
}

export const CourseSkeleton = ({ section }: CourseSkeletonProps) => (
  <Themed brand={DEEPLY_BRAND}>
    <div className="xwin is-push">
      <div className="xwin-page">
        <header className="xwin-head">
          <ExpandedBackLink href="/" />
          <p className="xwin-title">
            <SkeletonText width="12em" />
          </p>
          <div className="xwin-module-menu">
            <SkeletonText width="6em" />
          </div>
          <div className="xwin-actions">
            <span className="btn ghost xwin-chat-toggle skel-fill">Chat</span>
          </div>
        </header>
        <div className="xwin-body">
          <CourseTocSkeleton />
          <main className="xwin-read">{section?.kind === 'm' ? <ModuleSkeleton /> : <CourseHomeSkeleton />}</main>
        </div>
      </div>
    </div>
  </Themed>
);
