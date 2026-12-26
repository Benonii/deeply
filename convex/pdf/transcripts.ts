import type { PageTranscript, PDFFigure } from './types';

const PAGE_MARK = /^=== PAGE (\d+) ===[ \t]*$/gm;

const FIGURE_LINE = /^\[Figure:([^|\n]+)\|(.+)\][ \t]*$/gm;

const CODE_FENCE_LINE = /^```(?:markdown|md|text)?[ \t]*$/;

function removeOuterFence(copiedText: string): string {
  const lines = copiedText.trim().split('\n');
  const isFenced = lines.length > 1 && CODE_FENCE_LINE.test(lines[0]) && lines.at(-1)?.trim() === '```';
  return isFenced ? lines.slice(1, -1).join('\n') : copiedText;
}

export function listFigures(text: string): PDFFigure[] {
  return [...text.matchAll(FIGURE_LINE)].map(([, label, description]) => ({
    label: label.trim(),
    description: description.trim()
  }));
}

export function writeFigureLine({ label, description }: PDFFigure): string {
  return `[Figure: ${label} | ${description}]`;
}

export function removeFigureLines(text: string): string {
  return text.replace(FIGURE_LINE, '');
}

export function readTranscripts(copiedText: string): Map<number, PageTranscript> {
  const transcript = removeOuterFence(copiedText);
  const marks = [...transcript.matchAll(PAGE_MARK)];
  return new Map(
    marks.map((mark, index) => {
      const text = transcript.slice(mark.index + mark[0].length, marks[index + 1]?.index).trim();
      return [Number(mark[1]), { text, figures: listFigures(text) }];
    })
  );
}
