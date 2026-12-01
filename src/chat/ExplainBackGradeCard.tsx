import { Check, X } from 'lucide-react';
import { GlassLayer } from '../engine/GlassLayer';
import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { ExplainBackGradeView } from '../../convex/lib/types';

export const ExplainBackGradeCard = ({ result, status }: ToolCallMessagePartProps<unknown, ExplainBackGradeView>) => {
  if (!result) return status.type === 'running' ? <p className="chat-note">Marking…</p> : null;
  if (result.status === 'problem') return <p className="chat-note">{result.message}</p>;
  const metCount = result.points.filter((point) => point.isMet).length;
  return (
    <article
      className={`lcard glass-surface ${result.isPass ? 'is-pass' : 'is-fail'}`}
      aria-label="Explain-back marked"
    >
      <GlassLayer />
      <span className="lcard-kicker">
        Explain-back marked · {metCount} of {result.points.length} points
      </span>
      <p className="lcard-verdict">{result.isPass ? 'Solid' : 'Needs work'}</p>
      <ul className="lcard-items">
        {result.points.map((point) => (
          <li key={point.point} className={`lcard-item ${point.isMet ? 'is-right' : 'is-wrong'}`}>
            <span className="lcard-item-head">
              <span className="lcard-mark" role="img" aria-label={point.isMet ? 'Met' : 'Missed'}>
                {point.isMet ? <Check size={14} aria-hidden /> : <X size={14} aria-hidden />}
              </span>
              {point.point}
            </span>
            {point.note && <span className="lcard-item-body">{point.note}</span>}
          </li>
        ))}
      </ul>
      {!result.isPass && <p className="lcard-hint">Reply with another answer to be marked again.</p>}
    </article>
  );
};
