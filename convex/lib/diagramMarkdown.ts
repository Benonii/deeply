import { escapeMarkdownText, joinListMarkdown } from './inlineMarkdown';

import type { DiagramArrow, DiagramBox } from './types';

function writeBox({ label, sub }: DiagramBox): string {
  return `**${escapeMarkdownText(label)}**${sub ? ` (${escapeMarkdownText(sub)})` : ''}`;
}

export function writeDiagramMarkdown(boxes: DiagramBox[], arrows: DiagramArrow[]): string[] {
  const labels = new Map(boxes.map((box) => [box.id, box.label]));
  const writeEnd = (boxId: string) => `**${escapeMarkdownText(labels.get(boxId) ?? boxId)}**`;
  const writeArrow = ({ from, to, label }: DiagramArrow) =>
    `${writeEnd(from)} -> ${writeEnd(to)}${label ? `: ${escapeMarkdownText(label)}` : ''}`;
  return [
    `Boxes in the diagram:\n\n${joinListMarkdown(boxes.map(writeBox), false)}`,
    ...(arrows.length > 0 ? [`Arrows in the diagram:\n\n${joinListMarkdown(arrows.map(writeArrow), false)}`] : [])
  ];
}
