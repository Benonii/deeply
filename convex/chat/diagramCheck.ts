import { listDiagramProblems } from './diagram';
import { completeDiagram } from './diagramCompletion';

import type { ChatDiagram, DrawDiagramOutcome } from '../lib/types';

export function checkDiagram(input: ChatDiagram): DrawDiagramOutcome {
  const diagram = completeDiagram(input);
  const problems = listDiagramProblems(diagram, true);
  if (problems.length === 0) return { kind: 'drawn' };
  const boxIds = [...new Set(diagram.nodes.map((node) => node.id))].join(', ');
  const arrowIds = diagram.edges.map((edge) => edge.id).join(', ') || 'none';
  return {
    kind: 'rejected',
    problems: [
      ...problems,
      `give every box its own id and use only ids that exist, or add what is missing. Boxes: ${boxIds}. Arrows: ${arrowIds}`
    ]
  };
}
