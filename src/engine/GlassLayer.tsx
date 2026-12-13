import { useEffect, useId, useRef, useState } from 'react';

import { useColorScheme } from './colorScheme';

const DEFAULT_CORNER_RADIUS = 12;
const RIM_DEPTH = 18;
const GLASS_SETTLE_MILLISECONDS = 200;

type GlassMap = { width: number; height: number; mapUrl: string };

function signedDistanceToCard(x: number, y: number, width: number, height: number, cornerRadius: number) {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const insetX = Math.abs(x - halfWidth) - (halfWidth - cornerRadius);
  const insetY = Math.abs(y - halfHeight) - (halfHeight - cornerRadius);
  return Math.min(Math.max(insetX, insetY), 0) + Math.hypot(Math.max(insetX, 0), Math.max(insetY, 0)) - cornerRadius;
}

function buildDisplacementMap(width: number, height: number, cornerRadius: number) {
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = width;
  mapCanvas.height = height;
  const mapContext = mapCanvas.getContext('2d');
  if (!mapContext) return '';
  const image = mapContext.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const depthInside = -signedDistanceToCard(x + 0.5, y + 0.5, width, height, cornerRadius);
      let displaceX = 0;
      let displaceY = 0;
      if (depthInside > 0 && depthInside < RIM_DEPTH) {
        const normalX =
          signedDistanceToCard(x + 1.5, y + 0.5, width, height, cornerRadius) -
          signedDistanceToCard(x - 0.5, y + 0.5, width, height, cornerRadius);
        const normalY =
          signedDistanceToCard(x + 0.5, y + 1.5, width, height, cornerRadius) -
          signedDistanceToCard(x + 0.5, y - 0.5, width, height, cornerRadius);
        const normalLength = Math.hypot(normalX, normalY) || 1;
        const strength = (1 - depthInside / RIM_DEPTH) ** 2;
        displaceX = -(normalX / normalLength) * strength;
        displaceY = -(normalY / normalLength) * strength;
      }
      const offset = (y * width + x) * 4;
      image.data[offset] = 128 + displaceX * 127;
      image.data[offset + 1] = 128 + displaceY * 127;
      image.data[offset + 2] = 128;
      image.data[offset + 3] = 255;
    }
  }
  mapContext.putImageData(image, 0, 0);
  return mapCanvas.toDataURL();
}

function drawRim(canvas: HTMLCanvasElement, width: number, height: number, cornerRadius: number, isDark: boolean) {
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) return;
  context.clearRect(0, 0, width, height);
  context.strokeStyle = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.95)';
  context.lineWidth = 5;
  context.beginPath();
  context.roundRect(2.5, 2.5, width - 5, height - 5, cornerRadius - 2);
  context.stroke();
}

export function GlassLayer() {
  const canvasReference = useRef<HTMLCanvasElement>(null);
  const filterId = `glass-${useId().replace(/:/g, '')}`;
  const isDark = useColorScheme() === 'dark';
  const [glassMap, setGlassMap] = useState<GlassMap | null>(null);

  useEffect(() => {
    const canvas = canvasReference.current;
    const layer = canvas?.parentElement;
    if (!canvas || !layer) return;
    let frameRequest = 0;
    let settleTimer: ReturnType<typeof setTimeout> | undefined;
    let hasBuilt = false;
    const rebuild = () => {
      const width = Math.round(layer.clientWidth);
      const height = Math.round(layer.clientHeight);
      if (width < 2 * RIM_DEPTH || height < 2 * RIM_DEPTH) return;
      hasBuilt = true;
      const styledRadius = Number.parseFloat(getComputedStyle(layer).borderTopLeftRadius) || DEFAULT_CORNER_RADIUS;
      const cornerRadius = Math.min(styledRadius, width / 2, height / 2);
      drawRim(canvas, width, height, cornerRadius, isDark);
      setGlassMap((current) =>
        current && current.width === width && current.height === height
          ? current
          : { width, height, mapUrl: buildDisplacementMap(width, height, cornerRadius) }
      );
    };
    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frameRequest);
      clearTimeout(settleTimer);
      if (hasBuilt) {
        settleTimer = setTimeout(rebuild, GLASS_SETTLE_MILLISECONDS);
        return;
      }
      frameRequest = requestAnimationFrame(rebuild);
    });
    observer.observe(layer);
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frameRequest);
      clearTimeout(settleTimer);
    };
  }, [isDark]);

  return (
    <span className="glass-layer" aria-hidden>
      {glassMap && (
        <svg className="glass-filter" width="0" height="0">
          <filter
            id={filterId}
            x="0"
            y="0"
            width={glassMap.width}
            height={glassMap.height}
            filterUnits="userSpaceOnUse"
            primitiveUnits="userSpaceOnUse"
            colorInterpolationFilters="sRGB"
          >
            <feImage href={glassMap.mapUrl} x="0" y="0" width={glassMap.width} height={glassMap.height} result="map" />
            <feDisplacementMap
              in="SourceGraphic"
              in2="map"
              scale={RIM_DEPTH * 2}
              xChannelSelector="R"
              yChannelSelector="G"
            />
          </filter>
        </svg>
      )}
      <canvas ref={canvasReference} style={glassMap ? { filter: `url(#${filterId})` } : undefined} />
    </span>
  );
}
