import type { PaletteGroup, PaletteEntry } from '../types';

const FOUND_ITEM_LIMIT = 6;

const NO_MATCH = Number.POSITIVE_INFINITY;

function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, ' ');
}

function rankEntry(entry: PaletteEntry, query: string): number {
  const title = normalizeText(entry.title);
  if (title.startsWith(query)) return 0;
  if (` ${title}`.includes(` ${query}`)) return 1;
  const words = query.split(' ');
  if (words.every((word) => title.includes(word))) return 2;
  const everyText = normalizeText(`${entry.title} ${entry.detail ?? ''} ${entry.keywords ?? ''}`);
  return words.every((word) => ` ${everyText}`.includes(` ${word}`)) ? 3 : NO_MATCH;
}

export function searchPaletteGroups(groups: PaletteGroup[], searchText: string): PaletteGroup[] {
  const query = normalizeText(searchText);
  return groups
    .map(({ title, entries }) => {
      const rankedEntries = entries
        .map((entry) => ({ entry, rank: rankEntry(entry, query) }))
        .filter(({ rank }) => rank !== NO_MATCH)
        .sort((first, second) => first.rank - second.rank);
      return {
        bestRank: rankedEntries[0]?.rank ?? NO_MATCH,
        group: { title, entries: rankedEntries.slice(0, FOUND_ITEM_LIMIT).map(({ entry }) => entry) }
      };
    })
    .filter(({ bestRank }) => bestRank !== NO_MATCH)
    .sort((first, second) => first.bestRank - second.bestRank)
    .map(({ group }) => group);
}

export function readNextPosition(position: number, step: -1 | 1, itemCount: number): number {
  return itemCount === 0 ? 0 : (position + step + itemCount) % itemCount;
}
