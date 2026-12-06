import { checkChatDiagramLayout } from '../checks/diagramLayout/chatFit';
import { checkFlowStructure } from '../checks/diagramLayout/structure';
import { listDiagramProblems } from './diagram';

import type { ModelMessage } from 'ai';
import type { ChatDiagram, DrawDiagramOutcome } from '../lib/types';

const MAXIMUM_DIAGRAM_REJECTIONS = 2;

const isRejectedOutcome = (toolOutput: unknown): boolean =>
  typeof toolOutput === 'object' && toolOutput !== null && 'kind' in toolOutput && toolOutput.kind === 'rejected';

const countRejectionsInMessage = (message: ModelMessage): number => {
  if (message.role !== 'tool') return 0;
  return message.content.filter(
    (part) =>
      part.type === 'tool-result' &&
      part.toolName === 'draw_diagram' &&
      part.output.type === 'json' &&
      isRejectedOutcome(part.output.value)
  ).length;
};

export function countDiagramRejections(messages: ModelMessage[]): number {
  const lastUserIndex = messages.map((message) => message.role).lastIndexOf('user');
  return messages.slice(lastUserIndex + 1).reduce((total, message) => total + countRejectionsInMessage(message), 0);
}

const rejectWith = (problems: string[]): DrawDiagramOutcome => ({ kind: 'rejected', problems: [...new Set(problems)] });

export function checkDiagram(diagram: ChatDiagram, earlierRejections = 0): DrawDiagramOutcome {
  if (listDiagramProblems(diagram).length > 0) return rejectWith(checkFlowStructure(diagram));
  if (earlierRejections >= MAXIMUM_DIAGRAM_REJECTIONS) return { kind: 'drawn' };
  const problems = [...checkFlowStructure(diagram), ...checkChatDiagramLayout(diagram)];
  return problems.length === 0 ? { kind: 'drawn' } : rejectWith(problems);
}
