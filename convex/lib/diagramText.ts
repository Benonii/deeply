export const LEXEND_AVERAGE_EM = 0.56;
export const MONO_AVERAGE_EM = 0.6;
export const MINIMUM_TEXT_SIZE = 12;

const WIDE_CHARACTER_PATTERN =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Emoji_Presentation}\u3000-\u303F\uFF01-\uFF60]/gu;

export function countWideCharacters(text: string): number {
  return text.match(WIDE_CHARACTER_PATTERN)?.length ?? 0;
}

export function measureTextWidth(text: string, fontSize: number, averageEm = LEXEND_AVERAGE_EM): number {
  const wideCount = countWideCharacters(text);
  if (wideCount === 0) return text.length * averageEm * fontSize;
  const narrowCount = [...text].length - wideCount;
  return (wideCount + narrowCount * averageEm) * fontSize;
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
