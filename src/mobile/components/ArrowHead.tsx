import { Path } from 'react-native-svg';

import type { FlowPoint } from '../../types';

interface ArrowHeadProps {
  points: FlowPoint[];
  color: string;
}

const LENGTH = 9;

const HALF_WIDTH = 4.5;

export const ArrowHead = ({ points, color }: ArrowHeadProps) => {
  const [before, tip] = points.slice(-2);
  if (!before || !tip) return null;
  const distance = Math.hypot(tip.x - before.x, tip.y - before.y) || 1;
  const forward = { x: (tip.x - before.x) / distance, y: (tip.y - before.y) / distance };
  const base = { x: tip.x - forward.x * LENGTH, y: tip.y - forward.y * LENGTH };
  const side = { x: -forward.y * HALF_WIDTH, y: forward.x * HALF_WIDTH };
  const corners = [
    `${tip.x},${tip.y}`,
    `${base.x + side.x},${base.y + side.y}`,
    `${base.x - side.x},${base.y - side.y}`
  ];
  return <Path d={`M${corners.join(' L')} Z`} fill={color} />;
};
