import { summarizeChange } from '../../convex/edits/changeSummary';

import type { CardBlock, EditChange, LegacySavedEditOutcome, SavedEditOutcome } from '../../convex/edits/types';
import type { PaneSectionRequest } from '../types';

const LEGACY_LOCATION = { moduleId: '', sectionId: '', blockIndex: null };

const SHORT_CODE_LINES = 14;

const FIRST_OPTION_LETTER = 65;

const LONG_REMOVAL_LENGTH = 240;

const SHORT_REMOVAL_LENGTH = 110;

export function isLegacyOutcome(outcome: SavedEditOutcome | LegacySavedEditOutcome): outcome is LegacySavedEditOutcome {
  return !('kind' in outcome.change);
}

function splitLegacyText(text: string): CardBlock[] {
  return text
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim().length > 0)
    .map((paragraph) => ({ type: 'p', text: paragraph }));
}

export function readEditChange(outcome: SavedEditOutcome | LegacySavedEditOutcome): EditChange {
  if (!isLegacyOutcome(outcome)) return outcome.change;
  const { where, before, after } = outcome.change;
  if (before.length === 0)
    return {
      kind: 'example',
      where,
      location: LEGACY_LOCATION,
      sectionTitle: '',
      previousText: null,
      blocks: splitLegacyText(after)
    };
  return {
    kind: 'section',
    where,
    location: LEGACY_LOCATION,
    titleBefore: '',
    titleAfter: '',
    before: splitLegacyText(before),
    after: splitLegacyText(after)
  };
}

export function readEditSummary(outcome: SavedEditOutcome | LegacySavedEditOutcome): string {
  return isLegacyOutcome(outcome) ? summarizeChange(readEditChange(outcome)) : outcome.summary;
}

export function readEditPlace(outcome: SavedEditOutcome | LegacySavedEditOutcome): PaneSectionRequest | null {
  if (isLegacyOutcome(outcome)) return null;
  const { moduleId, sectionId, blockIndex } = outcome.change.location;
  return { moduleNumber: outcome.moduleNumber, moduleId, sectionId, blockIndex };
}

export function isLongCode(lineCount: number): boolean {
  return lineCount > SHORT_CODE_LINES;
}

export function keepFirstLines<Line>(lines: Line[], isExpanded: boolean): Line[] {
  return isExpanded || !isLongCode(lines.length) ? lines : lines.slice(0, SHORT_CODE_LINES - 4);
}

export function readOptionLetter(index: number): string {
  return String.fromCharCode(FIRST_OPTION_LETTER + index);
}

export function isLongRemoval(text: string): boolean {
  return text.length > LONG_REMOVAL_LENGTH;
}

export function shortenRemoval(text: string): string {
  const cut = text.slice(0, SHORT_REMOVAL_LENGTH);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1)).trimEnd()}…`;
}
