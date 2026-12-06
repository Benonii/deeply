import { findPartyColumn, measureMessageRoom, measureMessageSpan } from '../../lib/sequenceGeometry';
import { measurePartyLabel, measurePartyRoom, measurePartySub } from '../../lib/sequenceGeometry';
import { measureSequenceColumn, SEQUENCE_METRICS, wrapMessageLabel } from '../../lib/sequenceGeometry';
import { measureTextWidth } from '../../lib/diagramText';

import type { CodeDiagram, CodeDiagramParty } from '../../lib/types';

const checkParty = (party: CodeDiagramParty, room: number, containerWidth: number): string[] => [
  ...(measurePartyLabel(party.label) > room
    ? [`party "${party.label}" label is wider than its ${Math.round(room)}px column at ${containerWidth}px`]
    : []),
  ...(party.sub !== undefined && measurePartySub(party.sub) > room
    ? [`party "${party.label}" subtitle "${party.sub}" is wider than its column at ${containerWidth}px`]
    : [])
];

const checkMessages = (diagram: CodeDiagram, columnWidth: number, containerWidth: number): string[] =>
  diagram.messages.flatMap((message) => {
    const room = measureMessageRoom(columnWidth, measureMessageSpan(diagram, message));
    const lines = wrapMessageLabel(message.label, room);
    const isClipped = lines.some((line) => measureTextWidth(line, SEQUENCE_METRICS.messageLabelSize) > room);
    if (isClipped) return [`message ${message.id} label has a word wider than its arrow at ${containerWidth}px`];
    if (lines.length <= SEQUENCE_METRICS.maximumMessageLines) return [];
    return [
      `message ${message.id} label takes ${lines.length} lines at ${containerWidth}px; at most ${SEQUENCE_METRICS.maximumMessageLines} fit`
    ];
  });

export function checkSequenceLayout(diagram: CodeDiagram, containerWidth: number): string[] {
  const hasUnknownParty = diagram.messages.some((message) =>
    [message.from, message.to].some((partyID) => findPartyColumn(diagram, partyID) < 0)
  );
  if (hasUnknownParty) return [];
  const columnWidth = measureSequenceColumn(diagram.parties.length, containerWidth);
  const room = measurePartyRoom(columnWidth);
  return [
    ...diagram.parties.flatMap((party) => checkParty(party, room, containerWidth)),
    ...checkMessages(diagram, columnWidth, containerWidth)
  ];
}
