import { SkeletonText } from '../components/SkeletonText';

export const PlanSkeleton = () => (
  <section className="acc-spend" aria-busy="true">
    <p className="acc-label">
      <SkeletonText width="6em" />
    </p>
    <p className="acc-spend-line">
      <SkeletonText width="14em" />
    </p>
    <span className="acc-week-bar" />
    <p className="acc-fine">
      <SkeletonText width="16em" />
    </p>
  </section>
);
