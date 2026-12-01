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

function listTeachingSectionIds(placed: PlacedBlock[]): string[] {
  return [
    ...new Set(placed.filter((candidate) => isTeachingBlock(candidate.block)).map((candidate) => candidate.sectionId))
  ];
}

function findGroupingProblem(placed: PlacedBlock[]): CheckProblem[] {
  const checks = placed.filter((candidate) => candidate.block.type === 'check');
  const teachingSectionIds = listTeachingSectionIds(placed);
  if (checks.length < quizPlacementThresholds.minimumChecksToGroup) return [];
  if (teachingSectionIds.length < quizPlacementThresholds.minimumTeachingSectionsToGroup) return [];
  const lastTeachingSectionId = teachingSectionIds.at(-1);
  const lastTeachingSectionStart = placed.find((candidate) => candidate.sectionId === lastTeachingSectionId)?.position;
  if (lastTeachingSectionStart === undefined) return [];
  if (checks.some((candidate) => candidate.position < lastTeachingSectionStart)) return [];
  return [
    {
      where: checks[0].where,
      message: `all ${checks.length} quick checks sit in the last section of a module with ${teachingSectionIds.length} teaching sections`
    }
  ];
}

function findCoverageProblems(input: CheckInput, placed: PlacedBlock[], checkBlock: PlacedBlock): CheckProblem[] {
  if (checkBlock.block.type !== 'check') return [];
  const knownBefore = listConceptsKnownBefore(input);
  const taughtBefore = listConceptsTaughtBefore(input.pack, checkBlock.position);
  const proseBefore = placed
    .filter((candidate) => candidate.position < checkBlock.position && isTeachingBlock(candidate.block))
    .flatMap((candidate) => collectBlockProse(candidate.block));
  const newTerms = (input.pack.glossary ?? []).filter((term) => isTaughtInModule(term, input.pack.id));
  const shown = shorten(checkBlock.block.q, quizPlacementThresholds.questionCharsInMessage);
  const conceptId = checkBlock.block.conceptId;
  const problems: CheckProblem[] = [];
  if (conceptId !== undefined && taughtBefore !== null && !knownBefore.has(conceptId) && !taughtBefore.has(conceptId))
    problems.push({
      where: checkBlock.where,
      message: `"${shown}" tests ${conceptId}, which no section before it teaches`
    });
  for (const term of newTerms)
    if (mentionsPhrase(readQuestionText(checkBlock.block), term.term) && !isTermShownIn(term, proseBefore))
      problems.push({
        where: checkBlock.where,
        message: `"${shown}" asks about ${term.term}, which the lesson only teaches after it, or never`
      });
  return problems;
}

function checkQuizPlacement(input: CheckInput): CheckOutcome {
  const placed = listPlacedBlocks(input.pack);
  const grouping = findGroupingProblem(placed);
  const coverage = placed.flatMap((candidate) => findCoverageProblems(input, placed, candidate));
  const notes = [
    ...(grouping.length > 0
      ? [
          'quick checks go inline: put each check block right after the paragraphs that teach what it tests, and never group them in a closing section; the module quiz at the end is built from them'
        ]
      : []),
    ...coverage.map(
      (problem) =>
        `${problem.where}: ${problem.message}; move the check after the content it tests, or ask about something the module has taught by then`
    )
  ];
  const problems = [...grouping, ...coverage];
  return { pass: problems.length === 0, problems, fixNote: notes.join('; ') };
}

export const quizPlacementCheck: CheckModule = {
  checkId: 'quiz-placement',
  version: '2.0.0',
  stage: 'code',
  run: checkQuizPlacement
};
