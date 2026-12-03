import { SkeletonText } from '../components/SkeletonText';

interface AccountButtonSkeletonProps {
  hasMenu: boolean;
}

export const AccountButtonSkeleton = ({ hasMenu }: AccountButtonSkeletonProps) => (
  <div className={`acc-btn acc-btn-user ${hasMenu ? 'acc-btn-plain' : ''}`} aria-busy="true">
    <span className="acc-avatar skel-fill" style={{ width: 24, height: 24 }} />
    <span className="acc-btn-name">
      <SkeletonText width="7em" />
    </span>
    <span className="acc-pill skel-fill">00 cr</span>
  </div>
);
