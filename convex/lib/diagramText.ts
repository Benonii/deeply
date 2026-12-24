export const LEXEND_AVERAGE_EM = 0.56;
export const MONO_AVERAGE_EM = 0.6;
export const MINIMUM_TEXT_SIZE = 12;

export function measureTextWidth(text: string, fontSize: number, averageEm = LEXEND_AVERAGE_EM): number {
  return text.length * averageEm * fontSize;
}

export function wrapWords(
  text: string,
  maximumWidth: number,
  fontSize: number,
  averageEm = LEXEND_AVERAGE_EM
): string[] {
  const lines: string[] = [];
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const current = lines.at(-1);
    const joined = current === undefined ? word : `${current} ${word}`;
    if (current !== undefined && measureTextWidth(joined, fontSize, averageEm) <= maximumWidth)
      lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

export function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}
