import { StyleSheet, View } from 'react-native';

import { readMarkdownSegments } from '../../../convex/lib/fencedCode';
import { readProseBlocks } from '../../engine/proseBlocks';
import { useColors } from '../colors';
import { CARD_RADIUS } from '../sizes';
import { BulletList } from './BulletList';
import { CodeText } from './CodeText';
import { DataTable } from './DataTable';
import { RichText } from './RichText';

import type { ProseBlock } from '../../types';

interface MarkdownProps {
  text: string;
}

const ProseBlockView = ({ block }: { block: ProseBlock }) => {
  const colors = useColors();
  if (block.kind === 'heading') return <RichText text={block.text} size="large" weight="strong" />;
  if (block.kind === 'paragraph') return <RichText selectable text={block.text} color={colors.inkSoft} />;
  if (block.kind === 'table') return <DataTable header={block.header} rows={block.rows} />;
  return <BulletList entries={block.entries} firstNumber={block.kind === 'ordered' ? block.start : null} />;
};

export const Markdown = ({ text }: MarkdownProps) => {
  const colors = useColors();
  return (
    <View style={styles.blocks}>
      {readMarkdownSegments(text).map((segment, segmentIndex) =>
        segment.kind === 'code' ? (
          <View key={segmentIndex} style={[styles.code, { borderColor: colors.line }]}>
            <CodeText code={segment.text} language={segment.language} />
          </View>
        ) : (
          readProseBlocks(segment.text).map((block, blockIndex) => (
            <ProseBlockView key={`${segmentIndex}-${blockIndex}`} block={block} />
          ))
        )
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  blocks: { gap: 12 },
  code: { overflow: 'hidden', borderWidth: 1, borderRadius: CARD_RADIUS }
});
