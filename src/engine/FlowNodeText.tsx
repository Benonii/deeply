import { fitNodeText, NODE_LABEL_CHARACTER_WIDTH, NODE_SUB_CHARACTER_WIDTH } from '../../convex/lib/flowGeometry';
import { NODE_LABEL_LINE_HEIGHT, NODE_SUB_LINE_HEIGHT } from '../../convex/lib/flowGeometry';

import type { FlowNode } from '../types';

interface FlowNodeTextProps {
  node: FlowNode;
  width: number;
  height: number;
}

export const FlowNodeText = ({ node, width, height }: FlowNodeTextProps) => {
  const labelLines = node.labelLines ?? [node.label];
  const subLines = node.subLines ?? (node.sub ? [node.sub] : []);
  const extraHeight = (labelLines.length - 1) * NODE_LABEL_LINE_HEIGHT;
  const extraSubHeight = Math.max(0, subLines.length - 1) * NODE_SUB_LINE_HEIGHT;
  const labelTop = height / 2 + (subLines.length > 0 ? -4 : 5) - (extraHeight + extraSubHeight) / 2;
  const subTop = labelTop + extraHeight + 19;
  return (
    <>
      {labelLines.map((line, lineIndex) => (
        <text
          key={lineIndex}
          x={width / 2}
          y={labelTop + lineIndex * NODE_LABEL_LINE_HEIGHT}
          textAnchor="middle"
          className="node-label"
          {...fitNodeText(line, NODE_LABEL_CHARACTER_WIDTH, width)}
        >
          {line}
        </text>
      ))}
      {subLines.map((line, lineIndex) => (
        <text
          key={lineIndex}
          x={width / 2}
          y={subTop + lineIndex * NODE_SUB_LINE_HEIGHT}
          textAnchor="middle"
          className="node-sub"
          {...fitNodeText(line, NODE_SUB_CHARACTER_WIDTH, width)}
        >
          {line}
        </text>
      ))}
    </>
  );
};
