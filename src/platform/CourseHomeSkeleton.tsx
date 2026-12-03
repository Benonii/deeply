import { SkeletonText } from '../components/SkeletonText';

export const CourseHomeSkeleton = () => (
  <div className="home" aria-busy="true">
    <section className="hero">
      <div className="hero-inner">
        <div className="eyebrow">
          <SkeletonText width="16em" />
        </div>
        <h1>
          <SkeletonText width="6em" /> <SkeletonText width="4em" />
        </h1>
        <p className="hero-tag">
          <SkeletonText width="14em" />
        </p>
        <p className="lede">
          <SkeletonText width="20em" /> <SkeletonText width="10em" />
        </p>
        <div className="hero-cta">
          <span className="btn primary skel-fill">Start: the first module →</span>
        </div>
      </div>
    </section>
  </div>
);
