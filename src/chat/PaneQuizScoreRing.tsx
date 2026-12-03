const RING_RADIUS = 42;

const RING_LENGTH = 100;

interface PaneQuizScoreRingProps {
  correct: number;
  total: number;
}

export const PaneQuizScoreRing = ({ correct, total }: PaneQuizScoreRingProps) => {
  const share = total === 0 ? 0 : correct / total;
  return (
    <div className="pquiz-ring">
      <svg viewBox="0 0 100 100" aria-hidden>
        <circle className="pquiz-ring-track" cx="50" cy="50" r={RING_RADIUS} />
        <circle
          className="pquiz-ring-fill"
          cx="50"
          cy="50"
          r={RING_RADIUS}
          pathLength={RING_LENGTH}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - share)}
        />
      </svg>
      <span className="pquiz-ring-label">
        <span className="pquiz-ring-correct">{correct}</span>
        <span className="pquiz-ring-total">/{total}</span>
      </span>
    </div>
  );
};
