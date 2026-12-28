import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { MISSING_CELL_TEXT, readTableRow } from '../../../../convex/chat/diagram';
import { completeDiagram } from '../../../../convex/chat/diagramCompletion';
import { layoutChatDiagram } from '../../../../convex/chat/diagramLayout';
import { stripDiagramMarkers } from '../../../chat/diagramMarkers';
import { stripTableMarkers } from '../../../chat/tableText';
import { useColors } from '../../colors';
import { AppText } from '../../components/AppText';
import { DataTable } from '../../components/DataTable';
import { DiagramFigure } from '../../components/DiagramFigure';
import { CardNote } from './CardNote';

import type { ChatDiagram, ChatTable, DrawDiagramOutcome } from '../../../../convex/lib/types';
import type { ToolCardProps } from '../../types';

const DrawnDiagram = ({ input }: { input: ChatDiagram }) => {
  const [frameWidth, setFrameWidth] = useState(0);
  const diagram = useMemo(() => stripDiagramMarkers(completeDiagram(input)), [input]);
  const layout = useMemo(() => (frameWidth > 0 ? layoutChatDiagram(diagram, frameWidth) : null), [diagram, frameWidth]);
  return (
    <View onLayout={(event) => setFrameWidth(Math.floor(event.nativeEvent.layout.width))}>
      {layout && (
        <DiagramFigure
          joinsPlainArrows
          title={diagram.title}
          caption={diagram.caption}
          nodes={layout.nodes}
          edges={diagram.edges}
          steps={diagram.steps}
          size={layout}
          smallestWidth={layout.width}
        />
      )}
    </View>
  );
};

export const DiagramCard = ({ input, output }: ToolCardProps<DrawDiagramOutcome>) => {
  if (!output) return <CardNote text="Drawing a diagram" />;
  return output.kind === 'drawn' ? <DrawnDiagram input={input as ChatDiagram} /> : null;
};

const DrawnTable = ({ input }: { input: ChatTable }) => {
  const colors = useColors();
  const table = useMemo(() => stripTableMarkers(input), [input]);
  const rows = table.rows.map((row) => {
    const { label, valueTexts } = readTableRow(table, row);
    return [label, ...valueTexts].map((text) => text ?? MISSING_CELL_TEXT);
  });
  return (
    <View style={styles.table}>
      {!!table.title && <AppText weight="medium">{table.title}</AppText>}
      <DataTable header={table.columns} rows={rows} />
      {!!table.caption && (
        <AppText size="small" color={colors.muted}>
          {table.caption}
        </AppText>
      )}
    </View>
  );
};

export const TableCard = ({ input, output }: ToolCardProps<DrawDiagramOutcome>) => {
  if (!output) return <CardNote text="Drawing a table" />;
  return output.kind === 'drawn' ? <DrawnTable input={input as ChatTable} /> : null;
};

const styles = StyleSheet.create({ table: { gap: 8 } });
