import { CALLOUT_LABELS } from '../../../convex/lib/blockMarkdown';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { RichText } from '../components/RichText';
import { fadeColor } from '../palette';

import type { Block } from '../../../convex/lib/courseSchema';

interface CalloutBlockProps {
  block: Extract<Block, { type: 'callout' }>;
}

const LINE_OPACITY = 0.4;

export const CalloutBlock = ({ block }: CalloutBlockProps) => {
  const colors = useColors();
  const labelColors = {
    insight: colors.ink,
    warn: colors.secondInk,
    deep: colors.thirdInk,
    analogy: colors.inkSoft,
    rule: colors.right
  };
  const labelColor = labelColors[block.kind];
  const isPlain = block.kind === 'insight' || block.kind === 'analogy';
  return (
    <Card style={{ borderColor: isPlain ? colors.line : fadeColor(labelColor, LINE_OPACITY) }}>
      <AppText size="small" weight="medium" color={labelColor}>
        {CALLOUT_LABELS[block.kind]}
      </AppText>
      {block.title !== undefined && <RichText text={block.title} weight="strong" />}
      <RichText selectable text={block.text} color={colors.inkSoft} />
    </Card>
  );
};
