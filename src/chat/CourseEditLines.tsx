import { useState } from 'react';

import { isLongCode, keepFirstLines } from './courseEdits';

import type { CodeLine } from '../../convex/edits/types';

interface CourseEditLinesProps {
  lines: CodeLine[];
}

const LINE_SIGNS = { same: ' ', added: '+', removed: '−' };

export const CourseEditLines = ({ lines }: CourseEditLinesProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const shownLines = keepFirstLines(lines, isExpanded);
  return (
    <div className="cedit-code-wrap">
      <pre className="cedit-code">
        {shownLines.map((line, index) => {
          const key = `${index}-${line.mark}`;
          if (line.mark === 'skip')
            return (
              <span key={key} className="cedit-line is-skip">
                <span className="cedit-sign" aria-hidden="true">
                  ⋯
                </span>
                <span>
                  {line.count} unchanged {line.count === 1 ? 'line' : 'lines'}
                </span>
              </span>
            );
          return (
            <span key={key} className={`cedit-line is-${line.mark}`}>
              <span className="cedit-sign" aria-hidden="true">
                {LINE_SIGNS[line.mark]}
              </span>
              <span className="cedit-line-text">{line.text.length > 0 ? line.text : ' '}</span>
            </span>
          );
        })}
      </pre>
      {isLongCode(lines.length) && (
        <button type="button" className="lcard-link cedit-more" onClick={() => setIsExpanded(!isExpanded)}>
          {isExpanded ? 'Show less' : `Show all ${lines.length} lines`}
        </button>
      )}
    </div>
  );
};
