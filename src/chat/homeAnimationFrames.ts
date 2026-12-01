type Point = [number, number];
type Segment = Point[];
type ShapeBuilder = (seconds: number) => Segment[];

interface AnimationStep {
  kind: 'dots' | 'loop';
  build: ShapeBuilder;
  colorOffset: number;
}

const DOT_COLORS = ['#2f6fed', '#0f9f8f', '#d9772b', '#7a5af5', '#e0567a'];
const PARTICLE_COUNT = 420;
const ORBIT_DOT_COUNT = 7;
const MOVE_SECONDS = 0.55;
const GOLDEN_ANGLE = 2.399;

const straightLine = (fromX: number, fromY: number, toX: number, toY: number): Segment => [
  [fromX, fromY],
  [toX, toY]
];

function ellipseArc(centerX: number, centerY: number, radius: number, steps: number): Segment {
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (step / steps) * Math.PI * 2;
    return [centerX + Math.cos(angle) * radius, centerY + Math.sin(angle) * radius];
  });
}

function rotateSegment(segment: Segment, angle: number): Segment {
  return segment.map(([x, y]) => [
    x * Math.cos(angle) - y * Math.sin(angle),
    x * Math.sin(angle) + y * Math.cos(angle)
  ]);
}

const codeBrackets: ShapeBuilder = () => [
  [
    [-0.35, -0.55],
    [-0.9, 0],
    [-0.35, 0.55]
  ],
  straightLine(0.18, -0.7, -0.18, 0.7),
  [
    [0.35, -0.55],
    [0.9, 0],
    [0.35, 0.55]
  ]
];

const dnaHelix: ShapeBuilder = (seconds) => {
  const strands: Segment[] = [[], []];
  const rungs: Segment[] = [];
  for (let step = 0; step <= 60; step++) {
    const y = -0.9 + (step / 60) * 1.8;
    const phase = y * 4.2 + seconds * 3;
    strands[0].push([Math.sin(phase) * 0.42, y]);
    strands[1].push([Math.sin(phase + Math.PI) * 0.42, y]);
    if (step % 6 === 3) rungs.push(straightLine(Math.sin(phase) * 0.42, y, Math.sin(phase + Math.PI) * 0.42, y));
  }
  return [...strands, ...rungs];
};

const sumSign: ShapeBuilder = () => [
  [
    [0.55, -0.7],
    [-0.45, -0.7],
    [0.1, 0],
    [-0.45, 0.7],
    [0.55, 0.7]
  ]
];

const ruler: ShapeBuilder = (seconds) => {
  const segments: Segment[] = [
    [
      [-0.95, -0.22],
      [0.95, -0.22],
      [0.95, 0.22],
      [-0.95, 0.22],
      [-0.95, -0.22]
    ]
  ];
  for (let tick = 0; tick <= 12; tick++) {
    const x = -0.82 + tick * (1.64 / 12);
    const tickLength = tick % 4 === 0 ? 0.26 : tick % 2 === 0 ? 0.17 : 0.1;
    segments.push(straightLine(x, -0.22, x, -0.22 + tickLength));
  }
  return segments.map((segment) => rotateSegment(segment, -0.35 + Math.sin(seconds * 2) * 0.06));
};

const bubblingFlask: ShapeBuilder = (seconds) => {
  const tilt = Math.sin(seconds * 2.4) * 0.08;
  const bubbles = [0, 1, 2].map((bubbleIndex) => {
    const rise = (seconds * 0.6 + bubbleIndex / 3) % 1;
    return ellipseArc(-0.2 + bubbleIndex * 0.2, 0.74 - rise * 0.3, 0.05, 10);
  });
  const flask: Segment[] = [
    [
      [-0.18, -0.9],
      [-0.18, -0.25],
      [-0.7, 0.85],
      [0.7, 0.85],
      [0.18, -0.25],
      [0.18, -0.9]
    ],
    straightLine(-0.28, -0.9, 0.28, -0.9),
    straightLine(-0.47, 0.38, 0.47, 0.38),
    ...bubbles
  ];
  return flask.map((segment) => rotateSegment(segment, tilt));
};

const LOOP_CURVES: ((angle: number) => Point)[] = [
  (angle) => {
    const radius = 0.55 + 0.45 * Math.cos(5 * angle);
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  },
  (angle) => [Math.sin(2 * angle) * 0.95, Math.sin(angle) * 0.95],
  (angle) => {
    const radius = 0.62 + 0.38 * Math.sin(3 * angle);
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  },
  (angle) => {
    const radius = 0.5 + 0.5 * Math.abs(Math.cos(2 * angle)) ** 0.6;
    return [radius * Math.cos(angle), radius * Math.sin(angle)];
  },
  (angle) => [Math.cos(angle), Math.sin(angle)]
];

function buildLoopLayers(curve: (angle: number) => Point): ShapeBuilder {
  return (seconds) =>
    [0, 1, 2].map((layer) =>
      Array.from({ length: 241 }, (_, step): Point => {
        const angle = (step / 240) * Math.PI * 2 + seconds * 0.9 + layer * 0.5;
        const [x, y] = curve(angle);
        const wobble = (1 - layer * 0.19) * (1 + 0.04 * Math.sin(angle * 6 + seconds * 3 + layer));
        return [x * wobble * 0.95, y * wobble * 0.95];
      })
    );
}

const DOT_SHAPES = [codeBrackets, dnaHelix, sumSign, ruler, bubblingFlask];

const SEQUENCE: AnimationStep[] = DOT_SHAPES.flatMap((shape, shapeIndex) => [
  { kind: 'dots' as const, build: shape, colorOffset: shapeIndex },
  {
    kind: 'loop' as const,
    build: buildLoopLayers(LOOP_CURVES[shapeIndex % LOOP_CURVES.length]),
    colorOffset: shapeIndex
  }
]);

const holdSeconds = (step: AnimationStep) => (step.kind === 'dots' ? 1.2 : 1.0);
const CYCLE_SECONDS = SEQUENCE.reduce((sum, step) => sum + holdSeconds(step) + MOVE_SECONDS, 0);

const easeInOut = (progress: number) => (progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2);

function sampleAlong(segments: Segment[]): Point[] {
  const pieces: { from: Point; to: Point; start: number; length: number }[] = [];
  let totalLength = 0;
  for (const segment of segments) {
    for (let pointIndex = 1; pointIndex < segment.length; pointIndex++) {
      const from = segment[pointIndex - 1];
      const to = segment[pointIndex];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      pieces.push({ from, to, start: totalLength, length });
      totalLength += length;
    }
  }
  let pieceIndex = 0;
  return Array.from({ length: PARTICLE_COUNT }, (_, particle) => {
    const distance = (particle / PARTICLE_COUNT) * totalLength;
    while (pieceIndex < pieces.length - 1 && distance > pieces[pieceIndex].start + pieces[pieceIndex].length)
      pieceIndex++;
    const piece = pieces[pieceIndex];
    const fraction = piece.length ? (distance - piece.start) / piece.length : 0;
    return [
      piece.from[0] + (piece.to[0] - piece.from[0]) * fraction,
      piece.from[1] + (piece.to[1] - piece.from[1]) * fraction
    ];
  });
}

export function drawHomeAnimationFrame(context: CanvasRenderingContext2D, canvasSize: number, milliseconds: number) {
  const seconds = milliseconds / 1000;
  let timeInStep = seconds % CYCLE_SECONDS;
  let stepIndex = 0;
  while (timeInStep > holdSeconds(SEQUENCE[stepIndex]) + MOVE_SECONDS) {
    timeInStep -= holdSeconds(SEQUENCE[stepIndex]) + MOVE_SECONDS;
    stepIndex++;
  }
  const current = SEQUENCE[stepIndex];
  const next = SEQUENCE[(stepIndex + 1) % SEQUENCE.length];
  const blend = timeInStep < holdSeconds(current) ? 0 : easeInOut((timeInStep - holdSeconds(current)) / MOVE_SECONDS);
  const fromPoints = sampleAlong(current.build(seconds));
  const toPoints = sampleAlong(next.build(seconds));
  const lineStrength = (current.kind === 'loop' ? 1 - blend : 0) + (next.kind === 'loop' ? blend : 0);
  const scale = canvasSize * 0.4;
  const center = canvasSize / 2;
  context.clearRect(0, 0, canvasSize, canvasSize);

  const strokeLoop = (step: AnimationStep, strength: number) => {
    step.build(seconds).forEach((layer, layerIndex) => {
      context.beginPath();
      layer.forEach(([x, y], pointIndex) => {
        if (pointIndex === 0) context.moveTo(center + x * scale, center + y * scale);
        else context.lineTo(center + x * scale, center + y * scale);
      });
      context.strokeStyle = DOT_COLORS[(step.colorOffset + layerIndex) % DOT_COLORS.length];
      context.globalAlpha = strength * (0.9 - layerIndex * 0.2);
      context.lineWidth = (6.7 - layerIndex * 1.3) * (canvasSize / 1000);
      context.lineJoin = 'round';
      context.stroke();
    });
  };
  if (current.kind === 'loop' && blend < 1) strokeLoop(current, (1 - blend) ** 2);
  if (next.kind === 'loop' && blend > 0) strokeLoop(next, blend ** 2);

  const dotScale = canvasSize / 1000;
  for (let particle = 0; particle < PARTICLE_COUNT; particle++) {
    const [fromX, fromY] = fromPoints[particle];
    const [toX, toY] = toPoints[particle];
    const swirl = Math.sin(blend * Math.PI) * 0.35;
    const angle = particle * GOLDEN_ANGLE;
    const jitter = 0.012 * Math.sin(seconds * 6 + particle);
    const x = fromX + (toX - fromX) * blend + Math.cos(angle) * swirl + jitter;
    const y = fromY + (toY - fromY) * blend + Math.sin(angle) * swirl - jitter;
    context.beginPath();
    context.arc(center + x * scale, center + y * scale, (particle % 7 === 0 ? 5.6 : 4) * dotScale, 0, Math.PI * 2);
    context.fillStyle = DOT_COLORS[(particle + stepIndex * 3) % DOT_COLORS.length];
    context.globalAlpha = 0.95 * (1 - 0.85 * lineStrength);
    context.fill();
  }
  for (let orbitDot = 0; orbitDot < ORBIT_DOT_COUNT; orbitDot++) {
    const orbitAngle = seconds * (1.1 + orbitDot * 0.12) + orbitDot * 0.9;
    const orbitRadius = (0.98 + 0.06 * Math.sin(seconds * 2 + orbitDot)) * scale;
    context.beginPath();
    context.arc(
      center + Math.cos(orbitAngle) * orbitRadius,
      center + Math.sin(orbitAngle) * orbitRadius * 0.92,
      (6.5 + (orbitDot % 3) * 1.7) * dotScale,
      0,
      Math.PI * 2
    );
    context.fillStyle = DOT_COLORS[orbitDot % DOT_COLORS.length];
    context.globalAlpha = 0.85;
    context.fill();
  }
  context.globalAlpha = 1;
}
