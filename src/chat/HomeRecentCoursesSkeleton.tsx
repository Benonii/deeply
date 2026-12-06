import { SkeletonText } from '../components/SkeletonText';

const CARD_TITLE_WIDTHS = ['78%', '62%', '70%'];

export const HomeRecentCoursesSkeleton = () => (
  <section className="chat-home-recent" aria-hidden>
    <span className="chat-section-head">
      <SkeletonText width="7em" />
    </span>
    <div className="chat-home-recent-cards">
      {CARD_TITLE_WIDTHS.map((width) => (
        <div key={width} className="chat-home-card chat-home-card-skeleton">
          <span className="chat-item-mark skel-fill" />
          <span className="chat-home-card-title">
            <SkeletonText width={width} />
          </span>
          <span className="chat-home-card-progress">
            <span className="chat-home-card-ring-skeleton skel-fill" />
            <SkeletonText width="2em" />
          </span>
        </div>
      ))}
    </div>
  </section>
);
