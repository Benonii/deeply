import { collapseSpaces, shorten } from '../checks/moduleText';
import { buildModuleText, renderSection } from '../player/askContext';

import type { CourseSource } from '../player/types';
import type { CourseSearchHit, ReadModuleOutcome } from './types';

export const READ_MODULE_CHARACTERS = 32000;

const SEARCH_RESULT_LIMIT = 5;

const SNIPPET_LENGTH = 320;

const MINIMUM_WORD_LENGTH = 3;

const UNLIMITED_SECTION = Number.MAX_SAFE_INTEGER;

export function findModuleByReference(source: CourseSource, reference: string) {
  const trimmed = reference.trim().toLowerCase();
  const byNumber = /^\d+$/.test(trimmed) ? source.modules.find((pack) => pack.n === Number(trimmed)) : undefined;
  return byNumber ?? source.modules.find((pack) => pack.id === trimmed || pack.title.toLowerCase() === trimmed);
}

export function readModuleForTool(source: CourseSource, reference: string): ReadModuleOutcome {
  const pack = findModuleByReference(source, reference);
  if (!pack) {
    const modules = source.modules.map((candidate) => `${candidate.n}. ${candidate.title} (${candidate.id})`);
    return { kind: 'missing', modules };
  }
  const moduleText = buildModuleText(pack, '', {
    budget: READ_MODULE_CHARACTERS,
    selectedCharacters: READ_MODULE_CHARACTERS,
    nearbyCharacters: READ_MODULE_CHARACTERS,
    selectedMarker: '',
    hasBlockNumbers: false
  });
  return { kind: 'module', moduleNumber: pack.n, moduleId: pack.id, title: pack.title, text: moduleText.text };
}

export function listQueryWords(query: string): string[] {
  const words = query.toLowerCase().match(/[a-z0-9_()]+/g) ?? [];
  return [...new Set(words.filter((word) => word.length >= MINIMUM_WORD_LENGTH))];
}

function countHits(text: string, words: string[]): number {
  const lower = text.toLowerCase();
  return words.filter((word) => lower.includes(word)).length;
}

export function readSnippet(text: string, words: string[]): string {
  const flat = collapseSpaces(text);
  const lower = flat.toLowerCase();
  const first = Math.min(...words.map((word) => lower.indexOf(word)).filter((index) => index >= 0));
  const start = Number.isFinite(first) ? Math.max(0, first - SNIPPET_LENGTH / 4) : 0;
  return shorten(flat.slice(start), SNIPPET_LENGTH);
}

function listSectionHits(source: CourseSource, words: string[]): CourseSearchHit[] {
  return source.modules.flatMap((pack) =>
    pack.sections.map((section) => {
      const text = renderSection(section, UNLIMITED_SECTION).text;
      return {
        kind: 'section' as const,
        score: countHits(text, words),
        moduleNumber: pack.n,
        moduleId: pack.id,
        sectionId: section.id,
        title: section.title,
        snippet: readSnippet(text, words)
      };
    })
  );
}

function listClaimHits(source: CourseSource, words: string[]): CourseSearchHit[] {
  return (source.map?.sources ?? []).flatMap((researchSource) =>
    researchSource.claims.map((claim) => ({
      kind: 'claim' as const,
      score: countHits(`${claim.quote} ${claim.conceptId}`, words),
      title: researchSource.title,
      url: claim.url,
      snippet: shorten(claim.quote, SNIPPET_LENGTH)
    }))
  );
}

export function searchCourse(source: CourseSource, query: string): CourseSearchHit[] {
  const words = listQueryWords(query);
  if (words.length === 0) return [];
  return [...listSectionHits(source, words), ...listClaimHits(source, words)]
    .filter((hit) => hit.score > 0)
    .sort((left, right) => right.score - left.score)
    .slice(0, SEARCH_RESULT_LIMIT);
}
