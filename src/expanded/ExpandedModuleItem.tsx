import { Link } from '@farm.js/core/client';

import { readExpandedHref } from './expandedParams';

import type { ShellModule } from '../platform/model';
import type { ModuleProgress } from '../types';

interface ExpandedModuleItemProps {
  courseModule: ShellModule;
  href: string;
  progress: ModuleProgress;
  isCurrent: boolean;
  isChatOpen: boolean;
}

const PROGRESS_LABELS: Record<ModuleProgress, string> = {
  passed: 'passed',
  started: 'in progress',
  new: ''
};

const STATUS_LABELS: Record<ShellModule['status'], string> = {
  ready: '',
  pending: 'not written yet',
  writing: 'being written',
  failed: 'failed'
};

function readStateLabel(courseModule: ShellModule, progress: ModuleProgress): string {
  return courseModule.status === 'ready' ? PROGRESS_LABELS[progress] : STATUS_LABELS[courseModule.status];
}

export const ExpandedModuleItem = ({
  courseModule,
  href,
  progress,
  isCurrent,
  isChatOpen
}: ExpandedModuleItemProps) => {
  const stateLabel = readStateLabel(courseModule, progress);
  const stateClass = courseModule.status === 'ready' ? `is-${progress}` : `is-${courseModule.status}`;
  return (
    <Link
      prefetch={false}
      href={readExpandedHref(href, isChatOpen)}
      className={`xwin-toc-item ${stateClass}`}
      aria-current={isCurrent ? 'page' : undefined}
    >
      <span className="xwin-toc-n">{String(courseModule.n).padStart(2, '0')}</span>
      <span className="xwin-toc-title">{courseModule.title}</span>
      {stateLabel && <span className="xwin-toc-state">{stateLabel}</span>}
    </Link>
  );
};
