import { listUsedBoxes, toSequenceShape } from '../diagramLayout/structure';
import { listPlacedBlocks, stripMarks } from '../moduleText';

import type { CodeLogic, ModulePack } from '../../lib/courseSchema';
import type { CodeDiagram, CodeDiagramMessage, FlowBlock } from '../../lib/types';
import type { JudgedDiagram, PlacedBlock } from '../types';

const describeBox = (box: { label: string; sub?: string }) =>
  box.sub === undefined || box.sub.length === 0 ? box.label : `${box.label} (${box.sub})`;

const describeArrow = (from: string, to: string, label: string | undefined) =>
  `- ${from} -> ${to}${label === undefined ? '' : `: ${label}`}`;

function describeUnusedBoxes(kind: string, boxes: { id: string; label: string }[], usedBoxes: Set<string>): string[] {
  const unused = boxes.filter((box) => !usedBoxes.has(box.id)).map((box) => box.label);
  return unused.length === 0 ? [] : [`${kind} no step lights: ${unused.join(', ')}`];
}

function renderStep(number: number, step: { title: string; text: string }, lines: string[]): string[] {
  return ['', `Step ${number}. ${stripMarks(step.title)}`, stripMarks(step.text), ...lines];
}

export function renderFlowDiagram(block: FlowBlock): string {
  const labels = new Map(block.nodes.map((node) => [node.id, node.label]));
  const readLabel = (id: string) => labels.get(id) ?? id;
  const usedEdges = new Set(block.steps.flatMap((step) => step.edges ?? []));
  const unusedEdges = block.edges.filter((edge) => !usedEdges.has(edge.id));
  const describeEdge = (edge: FlowBlock['edges'][number]) =>
    describeArrow(readLabel(edge.from), readLabel(edge.to), edge.label);
  const steps = block.steps.flatMap((step, index) => {
    const edges = block.edges.filter((edge) => step.edges?.includes(edge.id));
    const nodes = (step.nodes ?? []).map(readLabel);
    return renderStep(index + 1, step, [
      `Highlighted boxes: ${nodes.length === 0 ? 'none' : nodes.join(', ')}`,
      ...(edges.length === 0 ? ['Highlighted arrows: none'] : ['Highlighted arrows:', ...edges.map(describeEdge)])
    ]);
  });
  return [
    `Diagram: ${block.title}`,
    ...(block.caption === undefined ? [] : [`Caption: ${block.caption}`]),
    `Boxes: ${block.nodes.map(describeBox).join(', ')}`,
    ...describeUnusedBoxes('Boxes', block.nodes, listUsedBoxes(block)),
    ...(unusedEdges.length === 0 ? [] : ['Arrows in no step:', ...unusedEdges.map(describeEdge)]),
    ...steps
  ].join('\n');
}

export function renderCodeDiagram(title: string, logic: CodeLogic, diagram: CodeDiagram): string {
  const labels = new Map(diagram.parties.map((party) => [party.id, party.label]));
  const readLabel = (id: string) => labels.get(id) ?? id;
  const describeMessage = (message: CodeDiagramMessage) =>
    describeArrow(readLabel(message.from), readLabel(message.to), message.label);
  const strayMessages = diagram.messages.filter((message) => message.step > logic.steps.length);
  const steps = logic.steps.flatMap((step, index) => {
    const arrows = diagram.messages.filter((message) => message.step === index + 1).map(describeMessage);
    return renderStep(index + 1, step, arrows.length === 0 ? ['Arrows: none'] : ['Arrows, in order:', ...arrows]);
  });
  return [
    `Diagram: ${title}`,
    `Goal: ${logic.goal}`,
    `Parts, left to right: ${diagram.parties.map(describeBox).join(', ')}`,
    ...describeUnusedBoxes('Parts', diagram.parties, listUsedBoxes(toSequenceShape(logic, diagram))),
    ...(strayMessages.length === 0 ? [] : ['Arrows in no step:', ...strayMessages.map(describeMessage)]),
    ...steps
  ].join('\n');
}

function judgeBlock({ block, where }: PlacedBlock): JudgedDiagram[] {
  if (block.type === 'flow')
    return [{ where, kind: 'flow', text: renderFlowDiagram(block), readerQuestions: block.readerQuestions ?? [] }];
  if (block.type !== 'code' || block.logic?.diagram === undefined) return [];
  const { logic } = block;
  const diagram = block.logic.diagram;
  const text = renderCodeDiagram(block.title ?? logic.goal, logic, diagram);
  return [{ where, kind: 'code', text, readerQuestions: diagram.readerQuestions ?? [] }];
}

export function listJudgedDiagrams(pack: ModulePack): JudgedDiagram[] {
  return listPlacedBlocks(pack).flatMap(judgeBlock);
}
