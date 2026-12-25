import type { ChatDiagram, DrawableDiagram } from '../lib/types';

const UNTITLED_DIAGRAM = 'Diagram';

function completeNodes(diagram: ChatDiagram): DrawableDiagram['nodes'] {
  return diagram.nodes.map((node, index) => {
    const name = node.id || node.label || `box ${index + 1}`;
    return { ...node, id: name, label: node.label || name };
  });
}

function buildBoxFinder(nodes: DrawableDiagram['nodes']) {
  const ids = new Set(nodes.map((node) => node.id));
  return (reference: string): string => {
    if (ids.has(reference)) return reference;
    const named = nodes.filter((node) => node.label.toLowerCase() === reference.toLowerCase());
    return named.length === 1 ? named[0].id : reference;
  };
}

function completeEdges(diagram: ChatDiagram, findBox: (reference: string) => string) {
  const usedIds = new Set<string>();
  return (diagram.edges ?? []).map((edge, index) => {
    const from = findBox(edge.from);
    const to = findBox(edge.to);
    const ends = `${from}->${to}`;
    const reference = edge.id || ends;
    const id = usedIds.has(reference) ? `${reference} (${index + 1})` : reference;
    usedIds.add(id);
    return { edge: { id, from, to, ...(edge.label ? { label: edge.label } : {}) }, references: [reference, ends] };
  });
}

export function completeDiagram(diagram: ChatDiagram): DrawableDiagram {
  const nodes = completeNodes(diagram);
  const findBox = buildBoxFinder(nodes);
  const arrows = completeEdges(diagram, findBox);
  const findArrows = (reference: string): string[] => {
    const ends = reference
      .split('->')
      .map((end) => findBox(end.trim()))
      .join('->');
    const named = arrows
      .filter(({ references }) => references.includes(reference) || references.includes(ends))
      .map(({ edge }) => edge.id);
    return named.length > 0 ? named : [reference];
  };
  return {
    title: diagram.title || UNTITLED_DIAGRAM,
    ...(diagram.caption ? { caption: diagram.caption } : {}),
    nodes,
    edges: arrows.map(({ edge }) => edge),
    steps: (diagram.steps ?? []).map((step) => ({
      title: step.title ?? '',
      text: step.text ?? '',
      nodes: (step.nodes ?? []).map(findBox),
      edges: (step.edges ?? []).flatMap(findArrows)
    }))
  };
}
