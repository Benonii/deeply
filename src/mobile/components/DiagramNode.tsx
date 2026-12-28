import { G, Rect, Text as SvgText } from 'react-native-svg';

import { measureNode, NODE_LABEL_FONT_SIZE, NODE_LABEL_LINE_HEIGHT } from '../../../convex/lib/flowGeometry';
import { NODE_SUB_FONT_SIZE, NODE_SUB_LINE_HEIGHT } from '../../../convex/lib/flowGeometry';
import { useColors } from '../colors';
import { fadeColor } from '../palette';
import { FONTS } from '../sizes';

import type { FlowNode } from '../../types';

interface DiagramNodeProps {
  node: FlowNode;
  isActive: boolean;
}

const TONE_COLORS = { yellow: 'accent', plain: 'accent', red: 'second', purple: 'third' } as const;

export const DiagramNode = ({ node, isActive }: DiagramNodeProps) => {
  const colors = useColors();
  const box = measureNode(node);
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  const tone = node.tone ?? 'plain';
  const toneColor = colors[TONE_COLORS[tone]];
  const restingLine = tone === 'plain' ? colors.strongLine : fadeColor(toneColor, 0.4);
  const labelLines = node.labelLines ?? [node.label];
  const subLines = node.subLines ?? (node.sub ? [node.sub] : []);
  const extraHeight = (labelLines.length - 1) * NODE_LABEL_LINE_HEIGHT;
  const extraSubHeight = Math.max(0, subLines.length - 1) * NODE_SUB_LINE_HEIGHT;
  const labelTop = height / 2 + (subLines.length > 0 ? -4 : 5) - (extraHeight + extraSubHeight) / 2;
  const subTop = labelTop + extraHeight + 19;
  return (
    <G x={node.x} y={node.y}>
      <Rect
        width={width}
        height={height}
        rx={12}
        fill={isActive ? colors.ground : colors.raised}
        stroke={isActive ? toneColor : restingLine}
        strokeWidth={isActive ? 2 : 1.2}
      />
      {isActive && <Rect width={width} height={height} rx={12} fill={fadeColor(toneColor, 0.1)} />}
      {labelLines.map((line, lineIndex) => (
        <SvgText
          key={lineIndex}
          x={width / 2}
          y={labelTop + lineIndex * NODE_LABEL_LINE_HEIGHT}
          textAnchor="middle"
          fill={colors.ink}
          fontFamily={FONTS.medium}
          fontSize={NODE_LABEL_FONT_SIZE}
        >
          {line}
        </SvgText>
      ))}
      {subLines.map((line, lineIndex) => (
        <SvgText
          key={lineIndex}
          x={width / 2}
          y={subTop + lineIndex * NODE_SUB_LINE_HEIGHT}
          textAnchor="middle"
          fill={colors.muted}
          fontFamily={FONTS.code}
          fontSize={NODE_SUB_FONT_SIZE}
        >
          {line}
        </SvgText>
      ))}
    </G>
  );
};
