import { useState } from 'react';

import { BuildStages } from './BuildStages';
import { ConnectClaudePrompt } from './ConnectClaudePrompt';
import { CourseCardOpen } from './CourseCardOpen';
import { CoursePickupNote } from './CoursePickupNote';
import { readModulesWritingProgress, readStageProgress, readStatusLabel } from './labels';
import { TOTAL_STAGES } from './labels';

import type { CourseCardView } from '../../convex/lib/types';

interface CourseCardProps {
  card: CourseCardView;
}

export const CourseCard = ({ card }: CourseCardProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const { status } = card;
  const isBuilding = status.kind === 'building';
  const pickup = isBuilding ? card.pickup : null;
  const modulesWriting = isBuilding ? readModulesWritingProgress(status.stage, card.modules) : null;

  return (
    <article className={`ccard ccard-${status.kind}`}>
      <div className="ccard-head">
        <h3 className="ccard-title">{card.title}</h3>
        <span className="ccard-state">
          {isBuilding && <span className="ccard-live" aria-hidden />}
          {readStatusLabel(status)}
        </span>
      </div>

      {card.tagline && <p className="ccard-tag">{card.tagline}</p>}

      {isBuilding && (
        <div className="ccard-progress">
          <div className="ccard-bar">
            <span style={{ width: `${Math.round(readStageProgress(status.stepsDone, modulesWriting) * 100)}%` }} />
          </div>
          <p className="ccard-meter">
            {status.stepsDone.length} of {TOTAL_STAGES} steps done
            {modulesWriting && `, ${modulesWriting.ready} of ${modulesWriting.total} modules written`}
          </p>
        </div>
      )}

      {status.kind === 'failed' && status.reason && <p className="ccard-reason">{status.reason}</p>}

      {pickup && <CoursePickupNote pickup={pickup} />}

      {pickup?.kind === 'waitingForClaude' && <ConnectClaudePrompt />}

      <div className="ccard-foot">
        <CourseCardOpen card={card} />
        <button
          className="ccard-more"
          type="button"
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded(!isExpanded)}
        >
          {isExpanded ? 'Less' : 'Details'}
        </button>
      </div>

      {isExpanded && (
        <div className="ccard-detail">
          {isBuilding && <BuildStages stage={status.stage} stepsDone={status.stepsDone} />}
          <dl className="ccard-facts">
            {card.modules && (
              <div>
                <dt>Modules</dt>
                <dd>
                  {card.modules.ready} of {card.modules.total} written
                </dd>
              </div>
            )}
            {card.modules && card.modules.conceptCount > 0 && (
              <div>
                <dt>Concepts</dt>
                <dd>{card.modules.conceptCount} covered</dd>
              </div>
            )}
            <div>
              <dt>Asked for</dt>
              <dd>{new Date(card.createdAt).toLocaleDateString()}</dd>
            </div>
            {card.origin && (
              <div>
                <dt>Started from</dt>
                <dd>{card.origin === 'chat' ? 'This chat' : 'Your Claude'}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </article>
  );
};
