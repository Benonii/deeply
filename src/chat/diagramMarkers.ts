import { stripCitationMarkers } from './citationMarkers';
import { stripDrawingMarks } from './drawingMarks';

import type { DrawableDiagram } from '../../convex/lib/types';

export function stripDiagramMarkers(diagram: DrawableDiagram): DrawableDiagram {
  return {
    title: stripDrawingMarks(diagram.title),
    caption: diagram.caption && stripDrawingMarks(diagram.caption),
    nodes: diagram.nodes.map((node) => ({
      ...node,
      label: stripDrawingMarks(node.label),
      sub: node.sub && stripDrawingMarks(node.sub)
    })),
    edges: diagram.edges.map((edge) => ({ ...edge, label: edge.label && stripDrawingMarks(edge.label) })),
    steps: diagram.steps.map((step) => ({
      ...step,
      title: stripDrawingMarks(step.title),
      text: stripCitationMarkers(step.text)
    }))
  };
}
