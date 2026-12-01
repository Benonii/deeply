import { useEffect, useRef } from 'react';

import { drawHomeAnimationFrame } from './homeAnimationFrames';

const STILL_FRAME_MILLISECONDS = 1500;

export const HomeAnimation = () => {
  const canvasReference = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = canvasReference.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;
    const canvasSize = Math.round(canvas.clientWidth * Math.min(window.devicePixelRatio || 1, 2));
    canvas.width = canvasSize;
    canvas.height = canvasSize;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      drawHomeAnimationFrame(context, canvasSize, STILL_FRAME_MILLISECONDS);
      return;
    }
    let frameRequest = 0;
    const drawNextFrame = (milliseconds: number) => {
      drawHomeAnimationFrame(context, canvasSize, milliseconds);
      frameRequest = requestAnimationFrame(drawNextFrame);
    };
    frameRequest = requestAnimationFrame(drawNextFrame);
    return () => cancelAnimationFrame(frameRequest);
  }, []);
  return <canvas ref={canvasReference} className="chat-home-animation" aria-hidden />;
};
