const LEADING_ARTICLES = new Set(['a', 'an', 'the']);

export function readGreetingName(name: string | null | undefined): string | null {
  const words = name?.trim().split(/\s+/) ?? [];
  const firstWord = words[0];
  if (!firstWord) return null;
  return LEADING_ARTICLES.has(firstWord.toLowerCase()) ? words.join(' ') : firstWord;
}
