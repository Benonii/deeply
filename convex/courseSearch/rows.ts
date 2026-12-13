import { collapseSpaces } from '../checks/moduleText';
import { renderSection } from '../player/askContext';
import { listCourseGlossary } from '../player/courseSource';

import type { CourseSource } from '../player/types';
import type { SearchRowDraft } from './types';

export const ROW_TEXT_LIMIT = 6000;

const UNLIMITED_SECTION = Number.MAX_SAFE_INTEGER;

export function hashText(text: string): string {
  let hash = 0xcbf29ce484222325n;
  for (const character of text) {
    hash ^= BigInt(character.codePointAt(0) ?? 0);
    hash = (hash * 0x100000001b3n) & 0xffffffffffffffffn;
  }
  return hash.toString(36);
}

function toDraft(fields: Omit<SearchRowDraft, 'text' | 'textHash'>, body: string): SearchRowDraft {
  const text = collapseSpaces(`${fields.title}\n${body}`).slice(0, ROW_TEXT_LIMIT);
  return { ...fields, text, textHash: hashText(text) };
}

function listSectionDrafts(source: CourseSource): SearchRowDraft[] {
  return source.modules.flatMap((pack) =>
    pack.sections.map((section) =>
      toDraft(
        {
          rowKey: `section:${pack.id}/${section.id}`,
          kind: 'section',
          moduleNumber: pack.n,
          moduleId: pack.id,
          moduleTitle: pack.title,
          sectionId: section.id,
          title: section.title
        },
        renderSection(section, UNLIMITED_SECTION).text
      )
    )
  );
}

function listTermDrafts(source: CourseSource): SearchRowDraft[] {
  return listCourseGlossary(source).map((term) =>
    toDraft({ rowKey: `term:${term.id}`, kind: 'term', title: term.term }, term.definition)
  );
}

function listClaimDrafts(source: CourseSource): SearchRowDraft[] {
  const claims = (source.map?.sources ?? []).flatMap((researchSource) =>
    researchSource.claims.map((claim) => ({ researchSource, claim }))
  );
  return claims.map(({ researchSource, claim }, claimIndex) =>
    toDraft({ rowKey: `claim:${claimIndex}`, kind: 'claim', title: researchSource.title, url: claim.url }, claim.quote)
  );
}

export function buildSearchRows(source: CourseSource): SearchRowDraft[] {
  const overview = toDraft(
    { rowKey: 'course', kind: 'course', title: source.title },
    [source.tagline, source.summary].join('\n')
  );
  return [overview, ...listSectionDrafts(source), ...listTermDrafts(source), ...listClaimDrafts(source)];
}

interface StoredRow {
  rowKey: string;
  textHash: string;
  hasEmbedding: boolean;
}

export function planIndexChanges(drafts: SearchRowDraft[], stored: StoredRow[], canEmbed: boolean) {
  const storedByKey = new Map(stored.map((row) => [row.rowKey, row]));
  const draftKeys = new Set(drafts.map((draft) => draft.rowKey));
  const changed = drafts.filter((draft) => {
    const existing = storedByKey.get(draft.rowKey);
    if (!existing || existing.textHash !== draft.textHash) return true;
    return canEmbed && !existing.hasEmbedding;
  });
  const removedKeys = stored.filter((row) => !draftKeys.has(row.rowKey)).map((row) => row.rowKey);
  return { changed, removedKeys };
}
