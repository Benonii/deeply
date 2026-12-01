import { useMemo } from 'react';

import { diffProse } from '../../convex/edits/proseDiff';
import { diffLines } from '../../convex/edits/textDiff';
import { CourseEditField } from './CourseEditField';
import { CourseEditLines } from './CourseEditLines';
import { CourseEditWords } from './CourseEditWords';

import type { CodeSampleChange } from '../../convex/edits/types';

interface CourseEditCodeSampleProps {
  change: CodeSampleChange;
}

export const CourseEditCodeSample = ({ change: { before, after } }: CourseEditCodeSampleProps) => {
  const codeLines = useMemo(() => diffLines(before.code, after.code), [before.code, after.code]);
  const printedLines = useMemo(
    () => diffLines((before.expectedOutput ?? '').trimEnd(), (after.expectedOutput ?? '').trimEnd()),
    [before.expectedOutput, after.expectedOutput]
  );
  return (
    <div className="cedit-diff">
      {before.code !== after.code && (
        <CourseEditField label={`Code · ${after.lang}`}>
          <CourseEditLines lines={codeLines} />
        </CourseEditField>
      )}
      {before.expectedOutput !== after.expectedOutput && (
        <CourseEditField label="Prints">
          <CourseEditLines lines={printedLines} />
        </CourseEditField>
      )}
      {before.note !== after.note && (
        <CourseEditField label="Note">
          <CourseEditWords pieces={diffProse(before.note ?? '', after.note ?? '')} />
        </CourseEditField>
      )}
    </div>
  );
};
