import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { FLOW_NODE_WIDTH } from '../../../convex/lib/flowGeometry';
import { useColors } from '../colors';
import { AppText } from './AppText';
import { Card } from './Card';
import { DiagramCanvas } from './DiagramCanvas';
import { DiagramSteps } from './DiagramSteps';

import type { ScrollViewInstance } from 'react-native';
import type { FlowEdge, FlowNode, FlowStep } from '../../types';

interface DiagramFigureProps {
  title: string;
  caption?: string;
  nodes: FlowNode[];
  edges: FlowEdge[];
  steps: FlowStep[];
  size: { width: number; height: number };
  smallestWidth: number;
  joinsPlainArrows?: boolean;
}

export const DiagramFigure = ({ title, caption, nodes, edges, steps, size, ...drawing }: DiagramFigureProps) => {
  const { smallestWidth, joinsPlainArrows = false } = drawing;
  const colors = useColors();
  const [stepIndex, setStepIndex] = useState(0);
  const [frameWidth, setFrameWidth] = useState(0);
  const scroller = useRef<ScrollViewInstance>(null);
  const step = steps[stepIndex];
  const drawnWidth = Math.max(frameWidth, smallestWidth);

  useEffect(() => {
    const activeNodes = nodes.filter((node) => step?.nodes?.includes(node.id));
    if (activeNodes.length === 0 || drawnWidth <= frameWidth) return;
    const left = Math.min(...activeNodes.map((node) => node.x));
    const right = Math.max(...activeNodes.map((node) => node.x + (node.w ?? FLOW_NODE_WIDTH)));
    const center = ((left + right) / 2) * (drawnWidth / size.width);
    scroller.current?.scrollTo({ x: Math.max(0, center - frameWidth / 2), animated: true });
  }, [step, nodes, drawnWidth, frameWidth, size.width]);

  return (
    <Card>
      <AppText weight="medium">{title}</AppText>
      <View onLayout={(event) => setFrameWidth(event.nativeEvent.layout.width)}>
        {frameWidth > 0 && (
          <ScrollView horizontal ref={scroller} showsHorizontalScrollIndicator={false}>
            <DiagramCanvas
              nodes={nodes}
              edges={edges}
              step={step}
              size={size}
              drawnWidth={drawnWidth}
              joinsPlainArrows={joinsPlainArrows}
            />
          </ScrollView>
        )}
      </View>
      {step && <DiagramSteps steps={steps} stepIndex={stepIndex} onChoose={setStepIndex} />}
      {caption !== undefined && (
        <AppText size="small" color={colors.muted} style={styles.caption}>
          {caption}
        </AppText>
      )}
    </Card>
  );
};

const styles = StyleSheet.create({ caption: { paddingTop: 4 } });
