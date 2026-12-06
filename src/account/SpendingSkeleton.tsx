import { SkeletonText } from '../components/SkeletonText';

export const SpendingSkeleton = () => (
  <section className="acc-spend" aria-busy="true">
    <p className="acc-spend-line">
      <SkeletonText width="11em" />
    </p>
    <p className="acc-fine">
      <SkeletonText width="16em" />
    </p>
  </section>
);
