import { SkeletonText } from '../components/SkeletonText';

const TITLE_WIDTHS = ['82%', '64%', '73%'];

export const ChatListSkeleton = () => (
  <div className="chat-items" aria-hidden>
    {TITLE_WIDTHS.map((width) => (
      <div key={width} className="chat-item">
        <span className="chat-item-trigger">
          <span className="chat-item-mark skel-fill" />
          <span className="chat-item-title">
            <SkeletonText width={width} />
          </span>
        </span>
      </div>
    ))}
  </div>
);
