import { findPartyColumn } from '../../convex/lib/sequenceGeometry';

import type { CSSProperties } from 'react';
import type { CodeDiagram, CodeDiagramMessage } from '../../convex/lib/types';

interface CodeSequenceMessageProps {
  diagram: CodeDiagram;
  message: CodeDiagramMessage;
  isActive: boolean;
  onOpenCode: () => void;
}

export const CodeSequenceMessage = ({ diagram, message, isActive, onOpenCode }: CodeSequenceMessageProps) => {
  const fromColumn = findPartyColumn(diagram, message.from);
  const toColumn = findPartyColumn(diagram, message.to);
  const firstColumn = Math.min(fromColumn, toColumn);
  const lastColumn = Math.max(fromColumn, toColumn);
  const placement = {
    gridColumn: `${firstColumn + 1} / ${lastColumn + 2}`,
    '--message-columns': lastColumn - firstColumn + 1
  } as CSSProperties;
  const sender = diagram.parties[fromColumn]?.label ?? message.from;
  const receiver = diagram.parties[toColumn]?.label ?? message.to;
  const classNames = ['sequence-message', isActive ? 'is-active' : '', toColumn < fromColumn ? 'is-leftward' : ''].join(
    ' '
  );
  return (
    <div className="sequence-row">
      <button
        type="button"
        className={classNames}
        style={placement}
        aria-label={`${sender} to ${receiver}: ${message.label}. Show the code`}
        onClick={onOpenCode}
      >
        <span className="sequence-message-label">{message.label}</span>
        <span className="sequence-message-line" aria-hidden />
      </button>
    </div>
  );
};
