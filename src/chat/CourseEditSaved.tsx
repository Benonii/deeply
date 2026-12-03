import { ChevronDown } from 'lucide-react';
import { useId, useMemo, useState } from 'react';

import { CourseEditDiff } from './CourseEditDiff';
import { CourseEditUndo } from './CourseEditUndo';
import { readEditChange, readEditPlace, readEditSummary } from './courseEdits';
import { usePaneControl } from './paneControl';
import { GlassLayer } from '../engine/GlassLayer';

import type { LegacySavedEditOutcome, SavedEditOutcome } from '../../convex/edits/types';

interface CourseEditSavedProps {
  outcome: SavedEditOutcome | LegacySavedEditOutcome;
}

export const CourseEditSaved = ({ outcome }: CourseEditSavedProps) => {
  const { openSection } = usePaneControl();
  const [isExpanded, setIsExpanded] = useState(false);
  const detailID = useId();
  const change = useMemo(() => readEditChange(outcome), [outcome]);
  const summary = useMemo(() => readEditSummary(outcome), [outcome]);
  const place = readEditPlace(outcome);
  return (
    <article className="lcard glass-surface cedit" aria-label="Course edit saved">
      <GlassLayer />
      <span className="lcard-kicker">Course edited · {change.where}</span>
      <button
        type="button"
        className={`cedit-summary ${isExpanded ? 'is-expanded' : ''}`}
        aria-expanded={isExpanded}
        aria-controls={detailID}
        onClick={() => setIsExpanded(!isExpanded)}
      >
        <span>{summary}</span>
        <ChevronDown className="cedit-summary-icon" size={16} strokeWidth={1.75} aria-hidden />
      </button>
      {isExpanded && (
        <div id={detailID} className="cedit-detail">
          <p className="cedit-reason">{outcome.reason}</p>
          <CourseEditDiff change={change} />
        </div>
      )}
      <div className="cedit-actions">
        {place && (
          <button type="button" className="btn ghost cedit-view" onClick={() => openSection(place)}>
            View in course
          </button>
        )}
        <CourseEditUndo editId={outcome.editId} />
      </div>
    </article>
  );
};
