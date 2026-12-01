import type { ExplainBackGrade } from '../types';

interface ExplainBackPointsProps {
  rubric: string[];
  grade: ExplainBackGrade;
}

export const ExplainBackPoints = ({ rubric, grade }: ExplainBackPointsProps) => (
  <ul className="explain-points">
    {rubric.map((point, index) => {
      const pointResult = grade.points[index];
      return (
        <li key={point} className={pointResult?.isMet ? 'met' : 'missed'} style={{ animationDelay: `${index * 70}ms` }}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            aria-hidden
          >
            {pointResult?.isMet ? <path d="M5 13l4 4L19 7" /> : <path d="M6 12h12" />}
          </svg>
          <span className="explain-point">
            <span className="explain-point-text">{point}</span>
            {pointResult && <span className="explain-point-note">{pointResult.note}</span>}
          </span>
        </li>
      );
    })}
  </ul>
);
