import { useMemo } from 'react';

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
  const change = useMemo(() => readEditChange(outcome), [outcome]);
  const summary = useMemo(() => readEditSummary(outcome), [outcome]);
  const place = readEditPlace(outcome);
  return (
    <article className="lcard glass-surface cedit" aria-label="Course edit saved">
      <GlassLayer />
      <span className="lcard-kicker">Course edited · {change.where}</span>
      <p className="cedit-reason">{outcome.reason}</p>
      <p className="cedit-summary">{summary}</p>
      <CourseEditDiff change={change} />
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
