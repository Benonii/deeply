import { parseTermReferences } from '../../lib/lessonMarks';
import { isTeachingBlock } from '../../lib/quiz';
import { collectBlockProse, listPlacedBlocks } from '../moduleText';
import { mentionsPhrase, shorten } from '../moduleText';
import { isTaughtInModule } from '../termText';
import { quizPlacementThresholds } from './thresholds';
import type { GlossaryTerm, ModulePack } from '../../lib/courseSchema';
import type { CheckInput, CheckModule, CheckOutcome } from '../types';
import type { CheckProblem, PlacedBlock } from '../types';

type CheckBlock = Extract<PlacedBlock['block'], { type: 'check' }>;

function readQuestionText(block: CheckBlock): string {
  return [block.q, ...block.options].join(' ');
}

function listConceptsKnownBefore({ pack, map }: CheckInput): Set<string> {
  const plan = map.modules.find((candidate) => candidate.id === pack.id);
  const known = new Set(map.concepts.filter((concept) => concept.role === 'assumed').map((concept) => concept.id));
  for (const earlier of map.modules)
    if (plan !== undefined && earlier.order < plan.order)
      for (const conceptId of earlier.conceptIds) known.add(conceptId);
  return known;
}

function listConceptsTaughtBefore(pack: ModulePack, promptPosition: number): Set<string> | null {
  if (!pack.sections.some((section) => section.conceptIds !== undefined)) return null;
  const taught = new Set<string>();
  const sectionsWithTeaching = new Set(
    listPlacedBlocks(pack)
      .filter((placed) => placed.position < promptPosition && isTeachingBlock(placed.block))
      .map((placed) => placed.sectionId)
  );
  for (const section of pack.sections)
    if (sectionsWithTeaching.has(section.id)) for (const conceptId of section.conceptIds ?? []) taught.add(conceptId);
  return taught;
}

function isTermShownIn(term: GlossaryTerm, prose: string[]): boolean {
  return prose.some(
    (text) => parseTermReferences(text).some((reference) => reference.id === term.id) || mentionsPhrase(text, term.term)
  );
}

function findPlacementProblem(placed: PlacedBlock[], prompt: PlacedBlock): CheckProblem[] {
  const teachingAfter = placed.filter(
    (candidate) => candidate.position > prompt.position && isTeachingBlock(candidate.block)
  );
  if (teachingAfter.length === 0) return [];
  return [
    {
      where: prompt.where,
      message: `the quiz prompt shows at the first check block, ${prompt.where}, and ${teachingAfter.length} teaching blocks follow it, from ${teachingAfter[0].where}`
    }
  ];
}

function findCoverageProblems(input: CheckInput, placed: PlacedBlock[], prompt: PlacedBlock): CheckProblem[] {
  const knownBefore = listConceptsKnownBefore(input);
  const taughtBefore = listConceptsTaughtBefore(input.pack, prompt.position);
  const proseBefore = placed
    .filter((candidate) => candidate.position < prompt.position && isTeachingBlock(candidate.block))
    .flatMap((candidate) => collectBlockProse(candidate.block));
  const newTerms = (input.pack.glossary ?? []).filter((term) => isTaughtInModule(term, input.pack.id));
  const problems: CheckProblem[] = [];
  placed.forEach((candidate) => {
    if (candidate.block.type !== 'check') return;
    const shown = shorten(candidate.block.q, quizPlacementThresholds.questionCharsInMessage);
    const conceptId = candidate.block.conceptId;
    if (conceptId !== undefined && taughtBefore !== null && !knownBefore.has(conceptId) && !taughtBefore.has(conceptId))
      problems.push({
        where: candidate.where,
        message: `"${shown}" tests ${conceptId}, which no section before the quiz prompt teaches`
      });
    for (const term of newTerms)
      if (mentionsPhrase(readQuestionText(candidate.block), term.term) && !isTermShownIn(term, proseBefore))
        problems.push({
          where: candidate.where,
          message: `"${shown}" asks about ${term.term}, which the lesson only teaches after the quiz prompt, or never`
        });
  });
  return problems;
}

function checkQuizPlacement(input: CheckInput): CheckOutcome {
  const placed = listPlacedBlocks(input.pack);
  const prompt = placed.find((candidate) => candidate.block.type === 'check');
  if (prompt === undefined) return { pass: true, problems: [], fixNote: '' };
  const placement = findPlacementProblem(placed, prompt);
  const coverage = findCoverageProblems(input, placed, prompt);
  const notes = [
    ...(placement.length > 0
      ? [
          'the quiz prompt shows where the first check block sits; move every check block to the end of the last section, after all teaching, with only explain-back blocks after them'
        ]
      : []),
    ...coverage.map(
      (problem) =>
        `${problem.where}: ${problem.message}; teach it before the quiz or ask about something the module has taught`
    )
  ];
  const problems = [...placement, ...coverage];
  return { pass: problems.length === 0, problems, fixNote: notes.join('; ') };
}

export const quizPlacementCheck: CheckModule = {
  checkId: 'quiz-placement',
  version: '1.0.0',
  stage: 'code',
  run: checkQuizPlacement
};
