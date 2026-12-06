import { measureTextWidth, MONO_AVERAGE_EM, wrapWords } from './diagramText';

import type { CodeDiagram, CodeDiagramMessage } from './types';

export const SEQUENCE_METRICS = {
  inlinePadding: 8,
  partyInset: 4,
  partyPadding: 10,
  partyBorder: 1,
  partyLabelSize: 13,
  partySubSize: 12,
  messageInset: 6,
  messageLabelSize: 13,
  maximumMessageLines: 2
};

export function measureSequenceColumn(partyCount: number, containerWidth: number): number {
  return (containerWidth - 2 * SEQUENCE_METRICS.inlinePadding) / partyCount;
}

export function measurePartyRoom(columnWidth: number): number {
  const { partyInset, partyPadding, partyBorder } = SEQUENCE_METRICS;
  return columnWidth - 2 * (partyInset + partyPadding + partyBorder);
}

export function measurePartyLabel(label: string): number {
  return measureTextWidth(label, SEQUENCE_METRICS.partyLabelSize);
}

export function measurePartySub(sub: string): number {
  return measureTextWidth(sub, SEQUENCE_METRICS.partySubSize, MONO_AVERAGE_EM);
}

export function findPartyColumn(diagram: CodeDiagram, partyID: string): number {
  return diagram.parties.findIndex((party) => party.id === partyID);
}

export function measureMessageSpan(diagram: CodeDiagram, message: CodeDiagramMessage): number {
  return Math.max(Math.abs(findPartyColumn(diagram, message.to) - findPartyColumn(diagram, message.from)), 1);
}

export function measureMessageRoom(columnWidth: number, span: number): number {
  return span * columnWidth - 2 * SEQUENCE_METRICS.messageInset;
}

export function wrapMessageLabel(label: string, room: number): string[] {
  return wrapWords(label, room, SEQUENCE_METRICS.messageLabelSize);
}

export function readSequenceStyle(partyCount: number): Record<string, string | number> {
  const { inlinePadding, partyInset, partyPadding, messageInset } = SEQUENCE_METRICS;
  return {
    '--sequence-columns': partyCount,
    '--sequence-inline-padding': `${inlinePadding}px`,
    '--sequence-party-inset': `${partyInset}px`,
    '--sequence-party-padding': `${partyPadding}px`,
    '--sequence-message-inset': `${messageInset}px`
  };
}
