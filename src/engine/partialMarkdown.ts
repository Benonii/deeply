const FENCE = /```/g;

const UNFINISHED_LINE_START = /^(?:`{1,2}|#{1,6}|\s*[-*•]|\s*\d+[.)]?)$/;

const STAR_BULLET = /^\s*\*\s/;

function isInsideOpenFence(text: string): boolean {
  return (text.match(FENCE)?.length ?? 0) % 2 === 1;
}

function removeCharacters(line: string, index: number, length: number): string {
  return line.slice(0, index) + line.slice(index + length);
}

function trimOpenMark(line: string): string {
  const openIndex = line.lastIndexOf('[[');
  return openIndex >= 0 && !line.includes(']]', openIndex) ? line.slice(0, openIndex) : line;
}

function trimOpenLink(line: string): string {
  return line.replace(/\[([^\]]*)\]\([^)]*$/, '$1').replace(/\[([^\]]*)$/, '$1');
}

function trimOpenCode(line: string): string {
  const ticks = [...line.matchAll(/`/g)];
  const lastTick = ticks.at(-1);
  return ticks.length % 2 === 1 && lastTick ? removeCharacters(line, lastTick.index, 1) : line;
}

function trimOpenBold(line: string): string {
  const pairs = [...line.matchAll(/\*\*/g)];
  const lastPair = pairs.at(-1);
  return pairs.length % 2 === 1 && lastPair ? removeCharacters(line, lastPair.index, 2) : line;
}

function listSingleStars(line: string): number[] {
  const stars: number[] = [];
  const firstIndex = STAR_BULLET.exec(line)?.[0].length ?? 0;
  for (let index = firstIndex; index < line.length; index += 1) {
    if (line[index] !== '*') continue;
    if (line[index + 1] === '*') {
      index += 1;
      continue;
    }
    stars.push(index);
  }
  return stars;
}

function trimOpenEmphasis(line: string): string {
  const stars = listSingleStars(line);
  const lastStar = stars.at(-1);
  return stars.length % 2 === 1 && lastStar !== undefined ? removeCharacters(line, lastStar, 1) : line;
}

function trimPartialLine(line: string): string {
  if (UNFINISHED_LINE_START.test(line)) return '';
  return trimOpenEmphasis(trimOpenBold(trimOpenCode(trimOpenLink(trimOpenMark(line)))));
}

export function trimPartialMarkdown(text: string): string {
  if (isInsideOpenFence(text)) return text;
  const lineStart = text.lastIndexOf('\n') + 1;
  return text.slice(0, lineStart) + trimPartialLine(text.slice(lineStart));
}
