import { listDiagramProblems } from '../../chat/diagram';
import { countWords } from '../../lib/diagramText';
import { diagramLayoutThresholds } from './thresholds';

import type { CodeLogic } from '../../lib/courseSchema';
import type { CodeDiagram, DiagramShape, LabelledDiagramShape } from '../../lib/types';

const { minimumBoxes, maximumBoxes, maximumLabelWords } = diagramLayoutThresholds;

const checkBoxCount = (count: number): string[] =>
  count < minimumBoxes || count > maximumBoxes
    ? [`has ${count} boxes; a diagram needs ${minimumBoxes} to ${maximumBoxes}`]
    : [];

const checkLabelWords = (kind: string, labels: string[]): string[] =>
  labels.flatMap((label) => {
    const words = countWords(label);
    if (words >= 1 && words <= maximumLabelWords) return [];
    return [`${kind} label "${label}" has ${words} words; use 1 to ${maximumLabelWords}`];
  });

export const listUsedBoxes = (shape: DiagramShape): Set<string> => {
  const edges = new Map(shape.edges.map((edge) => [edge.id, edge]));
  return new Set(
    shape.steps.flatMap((step) => [
      ...(step.nodes ?? []),
      ...(step.edges ?? []).flatMap((edgeID) => {
        const edge = edges.get(edgeID);
        return edge === undefined ? [] : [edge.from, edge.to];
      })
    ])
  );
};

const listUnusedParts = (shape: DiagramShape, describeBox: (id: string) => string): string[] => {
  const usedBoxes = listUsedBoxes(shape);
  const usedEdges = new Set(shape.steps.flatMap((step) => step.edges ?? []));
  return [
    ...shape.nodes.filter((node) => !usedBoxes.has(node.id)).map((node) => `${describeBox(node.id)} is in no step`),
    ...shape.edges.filter((edge) => !usedEdges.has(edge.id)).map((edge) => `arrow ${edge.id} is in no step`)
  ];
};

export const toSequenceShape = (logic: CodeLogic, diagram: CodeDiagram): DiagramShape => ({
  nodes: diagram.parties,
  edges: diagram.messages,
  steps: logic.steps.map((_, index) => ({
    edges: diagram.messages.filter((message) => message.step === index + 1).map((message) => message.id)
  }))
});

export function checkFlowStructure(shape: LabelledDiagramShape): string[] {
  const labels = new Map(shape.nodes.map((node) => [node.id, node.label]));
  return [
    ...listDiagramProblems(shape),
    ...checkBoxCount(shape.nodes.length),
    ...checkLabelWords(
      'box',
      shape.nodes.map((node) => node.label)
    ),
    ...checkLabelWords(
      'arrow',
      shape.edges.flatMap((edge) => edge.label ?? [])
    ),
    ...listUnusedParts(shape, (id) => `box "${labels.get(id) ?? id}"`),
    ...shape.steps.flatMap((step, index) =>
      (step.nodes ?? []).length + (step.edges ?? []).length === 0 ? [`step ${index + 1} highlights nothing`] : []
    )
  ];
}

const listQuietSteps = (logic: CodeLogic, shape: DiagramShape): string[] => {
  const firstTalkingStep = shape.steps.findIndex((step) => (step.edges ?? []).length > 0);
  return logic.steps.flatMap((step, index) => {
    if (step.skippable || index <= firstTalkingStep) return [];
    return (shape.steps[index].edges ?? []).length === 0 ? [`step ${index + 1} has no arrow in the diagram`] : [];
  });
};

export function checkSequenceStructure(logic: CodeLogic, diagram: CodeDiagram): string[] {
  const shape = toSequenceShape(logic, diagram);
  const labels = new Map(diagram.parties.map((party) => [party.id, party.label]));
  return [
    ...listDiagramProblems(shape),
    ...checkBoxCount(diagram.parties.length),
    ...checkLabelWords(
      'party',
      diagram.parties.map((party) => party.label)
    ),
    ...listUnusedParts(shape, (id) => `party "${labels.get(id) ?? id}"`),
    ...listQuietSteps(logic, shape)
  ];
}
