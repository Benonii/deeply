import { Text as SvgText, TSpan } from 'react-native-svg';

import { EDGE_LABEL_FONT_SIZE } from '../../../convex/lib/flowGeometry';
import { EDGE_LABEL_LINE_HEIGHT } from '../../../convex/lib/flowLabels';
import { useColors } from '../colors';
import { FONTS } from '../sizes';

import type { FlowLabelPlacement } from '../../types';

interface DiagramLabelProps {
  label: FlowLabelPlacement;
  isActive: boolean;
}

export const DiagramLabel = ({ label, isActive }: DiagramLabelProps) => {
  const colors = useColors();
  const firstLine = label.y - ((label.lines.length - 1) * EDGE_LABEL_LINE_HEIGHT) / 2 + EDGE_LABEL_FONT_SIZE / 3;
  const labelText = (paint: object) => (
    <SvgText textAnchor={label.anchor} fontFamily={FONTS.code} fontSize={EDGE_LABEL_FONT_SIZE} {...paint}>
      {label.lines.map((line, lineIndex) => (
        <TSpan key={lineIndex} x={label.x} y={firstLine + lineIndex * EDGE_LABEL_LINE_HEIGHT}>
          {line.replace(/ ?<\/>$/, '')}
        </TSpan>
      ))}
    </SvgText>
  );
  return (
    <>
      {labelText({ fill: colors.ground, stroke: colors.ground, strokeWidth: 4 })}
      {labelText({ fill: isActive ? colors.accentInk : colors.muted })}
    </>
  );
};
