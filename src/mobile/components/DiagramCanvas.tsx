import { useMemo } from 'react';
import { G, Path, Svg } from 'react-native-svg';

import { routeFlowEdges } from '../../../convex/lib/flowRouting';
import { useColors } from '../colors';
import { ArrowHead } from './ArrowHead';
import { DiagramLabel } from './DiagramLabel';
import { DiagramNode } from './DiagramNode';

import type { FlowEdge, FlowNode, FlowStep } from '../../types';

interface DiagramCanvasProps {
  nodes: FlowNode[];
  edges: FlowEdge[];
  step: FlowStep | undefined;
  size: { width: number; height: number };
  drawnWidth: number;
  joinsPlainArrows: boolean;
}

export const DiagramCanvas = ({ nodes, edges, step, size, drawnWidth, joinsPlainArrows }: DiagramCanvasProps) => {
  const colors = useColors();
  const { width, height } = size;
  const routes = useMemo(
    () => routeFlowEdges(nodes, edges, { width, height }, { joinsPlainArrows }),
    [nodes, edges, width, height, joinsPlainArrows]
  );
  const isActiveEdge = (edgeID: string) => step?.edges?.includes(edgeID) ?? false;
  const drawnRoutes = [...routes].sort(
    (first, second) => Number(isActiveEdge(first.edge.id)) - Number(isActiveEdge(second.edge.id))
  );
  return (
    <Svg width={drawnWidth} height={(drawnWidth * height) / width} viewBox={`0 0 ${width} ${height}`}>
      {drawnRoutes.map(({ edge, path, points }) => {
        const isActive = isActiveEdge(edge.id);
        const color = isActive ? colors.accentInk : colors.muted;
        return (
          <G key={edge.id}>
            <Path d={path} fill="none" stroke={color} strokeWidth={isActive ? 2.2 : 1.4} />
            <ArrowHead points={points} color={color} />
          </G>
        );
      })}
      {nodes.map((node) => (
        <DiagramNode key={node.id} node={node} isActive={step?.nodes?.includes(node.id) ?? false} />
      ))}
      {routes.map(
        ({ edge, label }) => label && <DiagramLabel key={edge.id} label={label} isActive={isActiveEdge(edge.id)} />
      )}
    </Svg>
  );
};
