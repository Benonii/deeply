import { shorten } from '../checks/moduleText';
import { buildQuizReview } from '../lib/quizReview';
import { fitText, wrapInTag } from '../lib/textBudget';
import { buildModuleText, renderConcepts } from '../player/askContext';
import { findModule, listCourseGlossary } from '../player/courseSource';

import type { ModulePack } from '../lib/courseSchema';
import type { ChatMemory, FittedText, QuizAttemptView } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { ChatCourseRequestBrief, LearnerConceptState, LearnerStateInput } from './types';
import type { SubCourseParentContext } from './types';
import type { PaneModulePosition, TextSegment } from './types';

export const OPEN_SECTION_MARKER = ' (open in the pane)';

const MISS_LINE_LIMIT = 6;

const MISS_TEXT_LENGTH = 160;

const GLOSSARY_DEFINITION_LENGTH = 140;

export const GLOSSARY_HEADING = 'Glossary, each term with the id to mark it as [[term-id]]:';

function renderModuleOutline(pack: ModulePack): string {
  const sections = pack.sections.map((section) => section.title).join(' · ');
  return `${pack.n}. ${pack.title} (id ${pack.id}): ${pack.summary}\n   Sections: ${sections}`;
}

function listBriefSegments(source: CourseSource): TextSegment[] {
  const header = [`Course: ${source.title}`, source.tagline, source.summary].filter(Boolean).join('\n');
  const modules = source.modules.map(renderModuleOutline).join('\n');
  const concepts = source.map ? renderConcepts(source.map, source.map.concepts) : '';
  const glossary = listCourseGlossary(source)
    .map((term) => `- [[${term.id}]] ${term.term}: ${shorten(term.definition, GLOSSARY_DEFINITION_LENGTH)}`)
    .join('\n');
  return [
    { name: 'header', text: header },
    { name: 'modules', text: `Modules:\n${modules}` },
    { name: 'glossary', text: glossary ? `${GLOSSARY_HEADING}\n${glossary}` : '' },
    { name: 'concepts', text: concepts ? `Concept map:\n${concepts}` : '' }
  ].filter((segment) => segment.text.length > 0);
}

export function renderCourseBrief(source: CourseSource, budget: number): FittedText {
  let remaining = budget;
  let isTrimmed = false;
  const kept: string[] = [];
  for (const segment of listBriefSegments(source)) {
    const fitted = fitText(segment.text, remaining);
    if (remaining <= 0) isTrimmed = true;
    if (remaining <= 0) continue;
    kept.push(fitted.text);
    remaining -= fitted.text.length + 2;
    if (fitted.isTrimmed) isTrimmed = true;
  }
  return { text: wrapInTag('course-brief', kept.join('\n\n')), isTrimmed };
}

export function renderRequestBrief(request: ChatCourseRequestBrief): string {
  const lines = [
    `Topic: ${request.topic}`,
    request.goal ? `Goal: ${request.goal}` : '',
    `Build stage: ${request.stage}`
  ];
  return wrapInTag('course-request', lines.filter(Boolean).join('\n'));
}

export function renderPaneLayer(source: CourseSource | null, pane: PaneModulePosition | null, budget: number) {
  const pack = source && pane ? findModule(source, pane.moduleId) : null;
  if (!source || !pane || !pack)
    return { text: wrapInTag('pane', 'The course pane is closed. Nothing is open to read.'), module: null };
  const section = pack.sections.find((candidate) => candidate.id === pane.sectionId) ?? pack.sections[0];
  const where = `The person is reading module ${pack.n} of ${source.modules.length}, "${pack.title}", section "${section?.title ?? ''}", in the course pane.`;
  const moduleText = buildModuleText(pack, section?.id ?? '', {
    budget,
    selectedCharacters: budget,
    nearbyCharacters: Math.floor(budget / 2),
    selectedMarker: OPEN_SECTION_MARKER,
    hasBlockNumbers: true
  });
  const attributes = `n="${pack.n}" id="${pack.id}" title="${pack.title}" section="${section?.title ?? ''}"`;
  return {
    text: `${wrapInTag('pane', where)}\n\n${wrapInTag('open-module', moduleText.text, attributes)}`,
    module: { id: pack.id, characters: moduleText.text.length, isTrimmed: moduleText.isTrimmed }
  };
}

function listCourseConceptIds(source: CourseSource): string[] {
  const fromMap = source.map?.concepts.filter((concept) => concept.role !== 'assumed').map((concept) => concept.id);
  const fromModules = source.modules.flatMap((pack) => pack.conceptIds ?? []);
  return [...new Set([...(fromMap ?? []), ...fromModules])];
}

function describeConcept(conceptId: string, state: LearnerConceptState | undefined): string {
  if (!state) return `- ${conceptId}: untested`;
  const tally = `${state.correct} of ${state.attempts} right`;
  if (state.lastResult === 'pass') return `- ${conceptId}: passed (${tally})`;
  return `- ${conceptId}: weak, last check failed (${tally})`;
}

function listMissLines(source: CourseSource, attempts: QuizAttemptView[]): string[] {
  return attempts.flatMap((attempt) => {
    const pack = findModule(source, attempt.moduleId);
    if (!pack) return [];
    const review = buildQuizReview(attempt, pack);
    return review.items
      .filter((reviewItem) => !reviewItem.isCorrect)
      .map(
        (reviewItem) =>
          `- module ${pack.n}, ${shorten(reviewItem.question, MISS_TEXT_LENGTH)}: picked ${reviewItem.pickedLetter} "${reviewItem.pickedAnswer}", the answer is ${reviewItem.correctLetter} "${reviewItem.correctAnswer}"`
      );
  });
}

function listParentConceptSection(parent: SubCourseParentContext | null | undefined): string[] {
  if (!parent) return [];
  const byConcept = new Map(parent.mastery.map((state) => [state.conceptId, state]));
  const taughtIds = parent.course.taughtConcepts.map((concept) => concept.id);
  const conceptIds = [...new Set([...taughtIds, ...byConcept.keys()])];
  const lines = conceptIds.map((id) => describeConcept(id, byConcept.get(id)));
  return [lines.length > 0 ? `Parent course concepts:\n${lines.join('\n')}` : 'Parent course concepts: none recorded.'];
}

export function renderLearnerState(input: LearnerStateInput, budget: number): FittedText {
  const { source } = input;
  const byConcept = new Map(input.mastery.map((state) => [state.conceptId, state]));
  const conceptIds = source ? listCourseConceptIds(source) : [];
  const concepts = conceptIds.map((id) => describeConcept(id, byConcept.get(id)));
  const misses = source ? listMissLines(source, input.attempts).slice(0, MISS_LINE_LIMIT) : [];
  const grades = input.explainBacks.map((grade) => `- ${grade.conceptId}: ${grade.isPass ? 'solid' : 'needs work'}`);
  const body = [
    concepts.length > 0 ? `Concepts:\n${concepts.join('\n')}` : 'Concepts: none recorded yet.',
    ...listParentConceptSection(input.parent),
    misses.length > 0 ? `Recent quiz misses:\n${misses.join('\n')}` : 'Recent quiz misses: none.',
    grades.length > 0 ? `Explain-back grades:\n${grades.join('\n')}` : 'Explain-back grades: none yet.'
  ].join('\n\n');
  const fitted = fitText(body, budget);
  return { text: wrapInTag('learner-state', fitted.text), isTrimmed: fitted.isTrimmed };
}

export function renderMemory(memory: ChatMemory | null, budget: number): FittedText {
  if (!memory?.text) return { text: '', isTrimmed: false };
  const fitted = fitText(memory.text, budget);
  return { text: wrapInTag('earlier-in-this-chat', fitted.text), isTrimmed: fitted.isTrimmed };
}

export const SITUATION_NOTE_TAG = 'current-situation';

const SITUATION_NOTE_LEAD =
  'Written by Deeply, not by the person: where they are right now and how they are doing. Their newest message follows.';

export function renderSituationNote(layers: string[], trailingLines: string[] = []): string {
  const layerText = layers.filter((text) => text.length > 0).join('\n\n');
  const body = [layerText, ...trailingLines].filter((text) => text.length > 0).join('\n');
  return body ? wrapInTag(SITUATION_NOTE_TAG, `${SITUATION_NOTE_LEAD}\n\n${body}`) : '';
}
