import { SkeletonText } from '../components/SkeletonText';
import { ModuleSkeleton } from '../platform/ModuleSkeleton';

interface CoursePaneLoadingProps {
  isSheet: boolean;
}

export const CoursePaneLoading = ({ isSheet }: CoursePaneLoadingProps) => (
  <>
    <header className={`cpane-head ${isSheet ? 'cpane-head-sheet' : ''}`} aria-hidden>
      {!isSheet && <span className="cpane-mark skel-fill" />}
      <span className="cpane-count">
        <SkeletonText width={isSheet ? '7em' : '12em'} />
      </span>
    </header>
    <div className="cpane-read">
      <ModuleSkeleton />
    </div>
  </>
);
