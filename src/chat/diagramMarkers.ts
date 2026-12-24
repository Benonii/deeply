import { stripCitationMarkers } from './citationMarkers';

import type { DrawableDiagram } from '../../convex/lib/types';

export function stripDiagramMarkers(diagram: DrawableDiagram): DrawableDiagram {
  return {
    title: stripCitationMarkers(diagram.title),
    caption: diagram.caption && stripCitationMarkers(diagram.caption),
    nodes: diagram.nodes.map((node) => ({
      ...node,
      label: stripCitationMarkers(node.label),
      sub: node.sub && stripCitationMarkers(node.sub)
    })),
    edges: diagram.edges.map((edge) => ({ ...edge, label: edge.label && stripCitationMarkers(edge.label) })),
    steps: diagram.steps.map((step) => ({
      ...step,
      title: stripCitationMarkers(step.title),
      text: stripCitationMarkers(step.text)
    }))
  };
}
