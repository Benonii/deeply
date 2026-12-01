const RING_RADIUS = 6.5;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

interface CourseProgressRingProps {
  percent: number;
}

export const CourseProgressRing = ({ percent }: CourseProgressRingProps) => (
  <span className="chat-item-ring" title={`${percent}% learned`}>
    <svg viewBox="0 0 16 16" aria-hidden>
      <circle className="chat-item-ring-track" cx="8" cy="8" r={RING_RADIUS} />
      <circle
        className="chat-item-ring-fill"
        cx="8"
        cy="8"
        r={RING_RADIUS}
        strokeDasharray={RING_LENGTH}
        strokeDashoffset={RING_LENGTH * (1 - percent / 100)}
      />
    </svg>
    <span className="chat-item-ring-percent">{percent}%</span>
  </span>
);
