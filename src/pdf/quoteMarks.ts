import { compactText } from '../../convex/pdf/words';

import type { PageViewport } from 'pdfjs-dist';

import type { PageMark, PagePoint, RunPart, TextRun } from './types';

const DESCENT_SHARE = 0.25;

interface PageCharacter {
  character: string;
  runIndex: number;
  startShare: number;
  endShare: number;
}

function listCharacters(runs: TextRun[]): PageCharacter[] {
  return runs.flatMap((run, runIndex) => {
    const characters = [...run.str];
    return characters.flatMap((character, position) =>
      [...compactText(character)].map((compactCharacter) => ({
        character: compactCharacter,
        runIndex,
        startShare: position / characters.length,
        endShare: (position + 1) / characters.length
      }))
    );
  });
}

export function findQuoteParts(runs: TextRun[], quote: string): RunPart[] {
  const compactQuote = [...compactText(quote)];
  const characters = listCharacters(runs);
  const start = characters.findIndex((_, offset) =>
    compactQuote.every((character, index) => characters[offset + index]?.character === character)
  );
  if (compactQuote.length === 0 || start === -1) return [];
  const parts = new Map<number, RunPart>();
  for (const { runIndex, startShare, endShare } of characters.slice(start, start + compactQuote.length))
    parts.set(runIndex, { runIndex, startShare: parts.get(runIndex)?.startShare ?? startShare, endShare });
  return [...parts.values()];
}

function listCorners({ transform, width, height }: TextRun, { startShare, endShare }: RunPart): PagePoint[] {
  const [alongX, alongY, upX, upY, originX, originY] = transform as number[];
  const alongLength = Math.hypot(alongX, alongY) || 1;
  const upLength = Math.hypot(upX, upY) || 1;
  const place = (along: number, up: number): PagePoint => [
    originX + (alongX / alongLength) * along + (upX / upLength) * up,
    originY + (alongY / alongLength) * along + (upY / upLength) * up
  ];
  const bottom = -height * DESCENT_SHARE;
  return [startShare * width, endShare * width].flatMap((along) => [
    place(along, bottom),
    place(along, bottom + height * (1 + DESCENT_SHARE))
  ]);
}

export function placeMark(run: TextRun, part: RunPart, viewport: PageViewport): PageMark {
  const corners = listCorners(run, part).map(([x, y]) => viewport.convertToViewportPoint(x, y) as PagePoint);
  const [lefts, tops] = [corners.map(([left]) => left), corners.map(([, top]) => top)];
  const [left, top] = [Math.min(...lefts), Math.min(...tops)];
  return {
    left: left / viewport.width,
    top: top / viewport.height,
    width: (Math.max(...lefts) - left) / viewport.width,
    height: (Math.max(...tops) - top) / viewport.height
  };
}

export function markQuote(runs: TextRun[], quote: string, viewport: PageViewport): PageMark[] {
  return findQuoteParts(runs, quote).map((part) => placeMark(runs[part.runIndex], part, viewport));
}
