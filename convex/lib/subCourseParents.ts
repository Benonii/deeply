import { findModule } from '../player/courseSource';

import type { Id } from '../_generated/dataModel';
import type { ModulePack } from './courseSchema';
import type { CourseSource } from '../player/types';
import type { CourseRequestParent, ParentCourseView, ParentTaughtConcept } from './types';
import type { ParentTaughtTerm, SubCourseAnchorView } from './types';

interface ParentCourseInput {
  parent: CourseRequestParent;
  learnerCourseId: string;
  source: CourseSource | null;
  parentChat: { id: Id<'chats'>; title: string } | null;
}

export function listTaughtModules(source: CourseSource, anchorModuleId: string): ModulePack[] {
  const anchorModule = findModule(source, anchorModuleId);
  if (!anchorModule) return source.modules;
  return source.modules.filter((pack) => pack.n <= anchorModule.n);
}

function findTeachingModule(modules: ModulePack[], pack: ModulePack, taughtIn: string | undefined): ModulePack {
  return (taughtIn ? modules.find((candidate) => candidate.id === taughtIn) : undefined) ?? pack;
}

export function listParentTaughtTerms(modules: ModulePack[]): ParentTaughtTerm[] {
  const terms = new Map<string, ParentTaughtTerm>();
  for (const pack of modules)
    for (const term of pack.glossary ?? []) {
      if (terms.has(term.id)) continue;
      const teacher = findTeachingModule(modules, pack, term.taughtIn);
      const { id, definition } = term;
      terms.set(id, { id, term: term.term, definition, moduleId: teacher.id, moduleNumber: teacher.n });
    }
  return [...terms.values()];
}

function readConceptName(source: CourseSource, pack: ModulePack, conceptId: string): string {
  const fromMap = source.map?.concepts.find((concept) => concept.id === conceptId)?.name;
  const fromGlossary = pack.glossary?.find((term) => term.id === conceptId)?.term;
  return fromMap ?? fromGlossary ?? conceptId.replace(/-/g, ' ');
}

export function listParentTaughtConcepts(source: CourseSource, modules: ModulePack[]): ParentTaughtConcept[] {
  const concepts = new Map<string, ParentTaughtConcept>();
  for (const pack of modules)
    for (const conceptId of pack.conceptIds ?? []) {
      if (concepts.has(conceptId)) continue;
      concepts.set(conceptId, { id: conceptId, name: readConceptName(source, pack, conceptId), moduleNumber: pack.n });
    }
  return [...concepts.values()];
}

export function describeAnchor(source: CourseSource | null, parent: CourseRequestParent): SubCourseAnchorView {
  const { anchor } = parent;
  const pack = source ? findModule(source, anchor.moduleId) : null;
  const section = pack?.sections.find((candidate) => candidate.id === anchor.sectionId);
  return {
    moduleId: anchor.moduleId,
    moduleNumber: pack?.n ?? null,
    moduleTitle: pack?.title ?? null,
    sectionId: anchor.sectionId ?? null,
    sectionTitle: section?.title ?? null,
    quote: anchor.quote ?? null
  };
}

export function buildParentCourseView({ parent, learnerCourseId, source, parentChat }: ParentCourseInput) {
  const modules = source ? listTaughtModules(source, parent.anchor.moduleId) : [];
  const view: ParentCourseView = {
    courseId: parent.courseId,
    learnerCourseId,
    chatId: parentChat?.id ?? null,
    title: source?.title ?? parentChat?.title ?? parent.courseId,
    anchor: describeAnchor(source, parent),
    taughtUntilModule: modules.at(-1)?.n ?? null,
    knownTerms: listParentTaughtTerms(modules),
    taughtConcepts: source ? listParentTaughtConcepts(source, modules) : []
  };
  return view;
}

export function toKnownGlossaryTerms(parent: ParentCourseView | null) {
  return (parent?.knownTerms ?? []).map(({ id, term, definition, moduleId }) => ({
    id,
    term,
    definition,
    taughtInParent: moduleId
  }));
}

function describeAnchorModule(anchor: SubCourseAnchorView): string {
  if (anchor.moduleNumber === null) return `module ${anchor.moduleId}`;
  return `module ${anchor.moduleNumber}, "${anchor.moduleTitle ?? anchor.moduleId}"`;
}

function describeAnchorSection(anchor: SubCourseAnchorView): string {
  if (anchor.sectionTitle) return `, section "${anchor.sectionTitle}"`;
  return anchor.sectionId ? `, section ${anchor.sectionId}` : '';
}

export function describeAnchorPlace(anchor: SubCourseAnchorView): string {
  return `${describeAnchorModule(anchor)}${describeAnchorSection(anchor)}`;
}
