import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

import { FLOW_CANVAS_MINIMUM_WIDTH } from '../../../convex/lib/flowGeometry';
import { layoutFlow } from '../../../convex/lib/flowLayout';
import { readSubjectID } from '../../engine/subjects';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { BulletList } from '../components/BulletList';
import { DataTable } from '../components/DataTable';
import { DiagramFigure } from '../components/DiagramFigure';
import { RichText } from '../components/RichText';
import { ArticleBlock } from './ArticleBlock';
import { CalloutBlock } from './CalloutBlock';
import { CodeSample } from './CodeSample';
import { ExplainBackBlock } from './ExplainBackBlock';
import { KeyTermsBlock } from './KeyTermsBlock';
import { QuickCheck } from './QuickCheck';
import { VideoBlock } from './VideoBlock';

import type { Block } from '../../../convex/lib/courseSchema';

interface FlowBlockProps {
  block: Extract<Block, { type: 'flow' }>;
}

const FlowBlock = ({ block }: FlowBlockProps) => {
  const { nodes, width, height } = useMemo(() => layoutFlow(block.nodes, block.edges), [block]);
  return (
    <DiagramFigure
      title={block.title}
      caption={block.caption}
      nodes={nodes}
      edges={block.edges}
      steps={block.steps}
      size={{ width, height: block.height ?? height }}
      smallestWidth={FLOW_CANVAS_MINIMUM_WIDTH}
    />
  );
};

interface BlockViewProps {
  block: Block;
  blockPath: string;
}

export const BlockView = ({ block, blockPath }: BlockViewProps) => {
  const colors = useColors();
  const subjectID = readSubjectID(block, blockPath);
  switch (block.type) {
    case 'p':
      return <RichText selectable text={block.text} color={colors.inkSoft} />;
    case 'h3':
      return <RichText text={block.text} size="large" weight="medium" />;
    case 'list':
      return <BulletList entries={block.items} firstNumber={block.ordered ? 1 : null} />;
    case 'callout':
      return <CalloutBlock block={block} />;
    case 'keyterms':
      return <KeyTermsBlock terms={block.terms} />;
    case 'compare':
      return (
        <View style={styles.table}>
          {block.caption !== undefined && <AppText weight="medium">{block.caption}</AppText>}
          <DataTable header={block.head} rows={block.rows} />
        </View>
      );
    case 'code':
      return <CodeSample block={block} />;
    case 'flow':
      return <FlowBlock block={block} />;
    case 'check':
      return <QuickCheck block={block} subjectID={subjectID} />;
    case 'video':
      return <VideoBlock block={block} />;
    case 'article':
      return <ArticleBlock block={block} subjectID={subjectID} />;
    case 'explainback':
      return <ExplainBackBlock block={block} subjectID={subjectID} />;
    default:
      return (
        <AppText size="small" color={colors.muted}>
          This part needs a newer version of the app.
        </AppText>
      );
  }
};

const styles = StyleSheet.create({ table: { gap: 8 } });
