export const BRIEF_TITLE_LIMIT = 80;

export const BRIEF_MINIMUM_WORDS = 120;

export const BRIEF_MAXIMUM_WORDS = 1200;

export const BRIEF_MINIMUM_SOURCES = 2;

export const BRIEF_MAXIMUM_SOURCES = 10;

export type BriefBasis = 'web' | 'material';

export interface BriefSource {
  title: string;
  url: string;
}

export interface BriefDraft {
  title: string;
  body: string;
  sources: BriefSource[];
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => word.length > 0).length;
}

function isWebAddress(url: string): boolean {
  try {
    return new URL(url).protocol === 'https:';
  } catch {
    return false;
  }
}

function removeTitleHeading(body: string, title: string): string {
  const [firstLine = '', ...rest] = body.split('\n');
  const heading = /^#{1,6}\s+(.*)$/.exec(firstLine.trim())?.[1]?.trim();
  return heading?.toLowerCase() === title.toLowerCase() ? rest.join('\n').trim() : body;
}

export function normalizeBriefDraft(draft: BriefDraft): BriefDraft {
  const seen = new Set<string>();
  const sources = draft.sources
    .map((source) => ({ title: source.title.trim(), url: source.url.trim() }))
    .filter((source) => {
      if (seen.has(source.url)) return false;
      seen.add(source.url);
      return true;
    });
  const title = draft.title.trim();
  return { title, body: removeTitleHeading(draft.body.trim(), title), sources };
}

export function listBriefProblems(draft: BriefDraft, basis: BriefBasis = 'web'): string[] {
  const problems: string[] = [];
  if (draft.title.length === 0 || draft.title.length > BRIEF_TITLE_LIMIT)
    problems.push(`Give the brief a title of 1 to ${BRIEF_TITLE_LIMIT} characters.`);
  const words = countWords(draft.body);
  if (words < BRIEF_MINIMUM_WORDS || words > BRIEF_MAXIMUM_WORDS)
    problems.push(
      `The body has ${words} words. Write ${BRIEF_MINIMUM_WORDS} to ${BRIEF_MAXIMUM_WORDS}, about a five minute read.`
    );
  const badSources = draft.sources.filter((source) => !isWebAddress(source.url));
  if (badSources.length > 0)
    problems.push(`These sources are not https links: ${badSources.map((source) => source.url).join(', ')}.`);
  const minimumSources = basis === 'material' ? 0 : BRIEF_MINIMUM_SOURCES;
  if (draft.sources.length < minimumSources || draft.sources.length > BRIEF_MAXIMUM_SOURCES)
    problems.push(
      `List ${BRIEF_MINIMUM_SOURCES} to ${BRIEF_MAXIMUM_SOURCES} different pages you found with web_search as sources.`
    );
  return problems;
}
