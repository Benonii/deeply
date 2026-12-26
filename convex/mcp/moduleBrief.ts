import { z } from 'zod';

import { CHECK_REGISTRY } from '../checks/registry';
import { MAX_RETRIES } from '../checks/runner';
import { CheckSubmission } from '../checks/submissionSchema';
import { codeLogicPrompt } from '../checks/codeLogic/prompt';
import { codeRunsPrompt } from '../checks/codeRuns/prompt';
import { loadThresholds } from '../checks/load/thresholds';
import { readableNamesRule } from '../checks/readableNames/prompt';
import { BRIEF_MODULE_RULES } from '../lib/briefRules';
import { SHORT_TITLE_RULE } from '../lib/titles';
import { DEFAULT_SAMPLE_LANGUAGES, PRODUCTION_SECTION_TITLE } from '../lib/codeSampleRules';
import { hasCodeSamples, isLastModule } from '../lib/codeSampleRules';
import { ModulePack } from '../lib/courseSchema';
import { JARGON_RULE, PLAIN_PROSE_RULE, TAUGHT_BEFORE_USE_RULE } from '../lib/writingRules';
import { describeQuizLength, FEWEST_QUIZ_QUESTIONS } from '../lib/quizList';
import { EXPLAIN_BACK_RULE, QUIZ_LIST_RULE, QUIZ_PLACEMENT_RULE, QUIZ_TRANSFER_RULE } from '../lib/writingRules';
import { MARK_SYNTAX } from './engineText';
import { describeAnchorPlace } from '../lib/subCourseParents';
import { listParentTermLines, PARENT_TERMS_RULE } from './parentText';

import type { Concept, ConceptMap, ModulePlan, Source } from '../lib/conceptMapSchema';
import type { GlossaryTerm } from '../lib/courseSchema';
import type { ParentCourseView } from '../lib/types';
import type { PlannedModule } from './types';

const PACK_SCHEMA = JSON.stringify(
  z.toJSONSchema(ModulePack.omit({ pageQuotes: true }).required({ quiz: true }), {
    io: 'input',
    unrepresentable: 'any'
  })
);

export const SUBMISSION_SCHEMA = JSON.stringify(
  z.toJSONSchema(CheckSubmission, { io: 'input', unrepresentable: 'any' })
);

interface BriefInput {
  map: ConceptMap;
  plan: ModulePlan;
  earlierModules: PlannedModule[];
  parent?: ParentCourseView | null;
  size?: 'brief' | null;
}

function describeSourceOfConcept(source: Source, conceptId: string): string[] {
  const claims = source.claims.filter((claim) => claim.conceptId === conceptId);
  return [
    `- ${source.id} (tier ${source.tier}) ${source.title} ${source.url}`,
    ...claims.map((claim) => `  claim: "${claim.quote}" ${claim.url}`)
  ];
}

function describeConcept(concept: Concept, map: ConceptMap): string[] {
  const sources = map.sources.filter((source) => concept.sourceIds.includes(source.id));
  const prerequisites = map.edges.filter((edge) => edge.to === concept.id).map((edge) => edge.from);
  return [
    `### ${concept.id} — ${concept.name} (${concept.role})`,
    `Definition to teach: ${concept.definition}`,
    ...(prerequisites.length > 0 ? [`Needs first: ${prerequisites.join(', ')}`] : []),
    ...sources.flatMap((source) => describeSourceOfConcept(source, concept.id))
  ];
}

function listEarlierTerms(earlierModules: PlannedModule[]): string[] {
  const lines: string[] = [];
  for (const earlier of earlierModules)
    for (const term of earlier.pack.glossary ?? [])
      if (term.taughtInParent === undefined)
        lines.push(`- [[${term.id}]] ${term.term}: ${term.definition} (taughtIn: ${earlier.plan.id})`);
  return lines;
}

function listConceptNames(map: ConceptMap, conceptIds: string[]): string {
  return conceptIds
    .map((conceptId) => map.concepts.find((concept) => concept.id === conceptId)?.name ?? conceptId)
    .join(', ');
}

function listServerCheckIds(): string {
  return CHECK_REGISTRY.filter(({ check }) => check.stage !== 'agent')
    .map((registration) => registration.check.checkId)
    .join(', ');
}

function listAgentChecks(): string[] {
  return CHECK_REGISTRY.filter(
    (registration) => registration.check.stage === 'agent' && registration.check.prompt !== undefined
  ).map(
    (registration) =>
      `### ${registration.check.checkId} (version ${registration.check.version}, mode ${registration.mode})\n\n${registration.check.prompt}`
  );
}

function listParentSection(parent: ParentCourseView | null | undefined): string[] {
  if (!parent) return [];
  const terms = listParentTermLines(parent);
  return [
    '## The parent course',
    `This is a sub-course of "${parent.title}". The learner started it from ${describeAnchorPlace(parent.anchor)} of the parent, so they know what the parent taught up to there.`,
    ...(terms.length > 0 ? [PARENT_TERMS_RULE, ...terms] : ['The parent taught no glossary terms.']),
    ''
  ];
}

function listCodeSampleRules(earlierModules: PlannedModule[], isClosingModule: boolean): string[] {
  const hasEarlierSamples = earlierModules.some((earlier) => hasCodeSamples(earlier.pack));
  return [
    '## Code samples',
    `- Every runnable code sample ships in ${DEFAULT_SAMPLE_LANGUAGES.join(' and ')}. Put the Python version in lang, code, runnable and expectedOutput, and the TypeScript version in variants as { "lang": "typescript", "runnable": "typescript", "code": ..., "expectedOutput": ... }. Both versions do the same thing and print the same output. The reader picks a language once and every sample follows.`,
    '- Add another language to variants only when the topic calls for it, such as sql for a database course or bash for a shell course. Never add one by habit.',
    '- Samples are small teaching versions, not production code. Keep them small, and explain once what they leave out instead of on every sample.',
    ...(hasEarlierSamples
      ? []
      : [
          `- If this module holds the course's first runnable sample, give that sample a note of one or two sentences saying it is a simplified version and that the closing "${PRODUCTION_SECTION_TITLE}" section shows the real thing.`
        ]),
    ...(isClosingModule
      ? [
          `- This is the last module. If the course has runnable samples, end it with a section titled "${PRODUCTION_SECTION_TITLE}". Put the course's simplified version next to a real production version: a code block of the production version, with the TypeScript version in variants and no runnable when it needs libraries the reader's runtime lacks, and a compare block with one row per gap (libraries, error handling, security, scale), naming what the simplified version does and what production does instead.`
        ]
      : []),
    ''
  ];
}

export function buildModuleBrief({ map, plan, earlierModules, parent, size }: BriefInput): string {
  const taughtHere = plan.conceptIds
    .map((conceptId) => map.concepts.find((concept) => concept.id === conceptId))
    .filter((concept): concept is Concept => concept !== undefined);
  const assumed = map.concepts.filter((concept) => concept.role === 'assumed').map((concept) => concept.id);
  const taughtEarlier = earlierModules.flatMap((earlier) => earlier.plan.conceptIds);
  const laterConceptIds = map.modules
    .filter((candidate) => candidate.order > plan.order)
    .flatMap((candidate) => candidate.conceptIds);
  const earlierTerms = listEarlierTerms(earlierModules);
  return [
    `# Writing brief: module ${plan.id} (${plan.order} of ${map.modules.length})`,
    '',
    `Objective: ${plan.objective.verb} ${plan.objective.object}, ${plan.objective.context}.`,
    `Course goal: ${map.goal.text}`,
    '',
    '## Concepts this module teaches',
    `Set pack.conceptIds to exactly these, in this order: ${plan.conceptIds.join(', ')}`,
    '',
    ...taughtHere.flatMap((concept) => [...describeConcept(concept, map), '']),
    '## Concepts you may name in the text',
    `Taught earlier: ${taughtEarlier.length > 0 ? listConceptNames(map, taughtEarlier) : 'none'}`,
    `Assumed known, never taught: ${assumed.length > 0 ? listConceptNames(map, assumed) : 'none'}`,
    `Never name these, a later module teaches them: ${laterConceptIds.length > 0 ? listConceptNames(map, laterConceptIds) : 'none'}`,
    '',
    '## Terms taught earlier',
    ...(earlierTerms.length > 0
      ? [
          'Mark them again where they appear. Repeat the glossary entry with taughtIn set to the module named here, or leave it out and mark the id alone.',
          ...earlierTerms
        ]
      : ['None yet. Every term you mark must be in this module’s glossary.']),
    '',
    ...listParentSection(parent),
    '## Writing',
    `- ${PLAIN_PROSE_RULE}`,
    `- ${JARGON_RULE}`,
    `- ${TAUGHT_BEFORE_USE_RULE}`,
    '',
    '## Quizzes',
    `- ${QUIZ_PLACEMENT_RULE}`,
    `- ${QUIZ_LIST_RULE}`,
    `- ${QUIZ_TRANSFER_RULE}`,
    `- ${EXPLAIN_BACK_RULE}`,
    '',
    ...listCodeSampleRules(earlierModules, isLastModule(map, plan)),
    ...(size === 'brief' ? [BRIEF_MODULE_RULES] : []),
    '## Marks',
    MARK_SYNTAX,
    '',
    '## Video and article cards',
    `A module teaches better with one good video or page per concept. For each concept above: call find_videos with this requestId and the conceptId, judge the candidates it returns, send your judgements to score_videos, and paste the blocks it hands back into the section that teaches that concept. Articles work the same way through vet_articles and score_articles. Send ids and judgements only; Deeply holds the metrics and does the scoring. Every link and video you paste is fetched again when you call submit_module, so a dead page fails the module.`,
    '',
    '## Limits code enforces',
    `- pack.id must be "${plan.id}" and pack.n must be ${plan.order}, matching the concept map.`,
    `- pack.schemaVersion must be 2.`,
    `- At most ${loadThresholds.maxNewConcepts} new concepts per module, at most ${loadThresholds.maxWordsPerSection} words per section.`,
    '- Every check block and every quiz question needs a conceptId from this module or an earlier one.',
    `- The quiz list has ${describeQuizLength(size)}. Each has an id of its own and the sectionId of the section that teaches the answer. A module without the list is refused.`,
    '- A quiz question that repeats a quick check of any module in the course fails, and so does a quick check that repeats a quiz question of another module.',
    '- Every check block sits right after the content it tests and asks only about what the module taught before it. Checks grouped in the last section fail when the module has two or more teaching sections.',
    '- A quiz question that shares the lesson’s numbers, code names or phrases with its examples fails as a copied scenario.',
    '- A glossary term used before its first mark, an abbreviation used with no definition, and a popover that leans on an untaught term all fail.',
    '- Every video block needs endSec greater than startSec, and every link must load.',
    `- ${readableNamesRule}`,
    `- ${SHORT_TITLE_RULE}`,
    `- ${MAX_RETRIES} rewrites are allowed. After that the module publishes with an unverified mark, unless a runnable block still fails in the browser. Quiz questions that still repeat a quick check are left out, and a module that would keep fewer than ${FEWEST_QUIZ_QUESTIONS} stays out of the course.`,
    '',
    codeRunsPrompt,
    '',
    codeLogicPrompt,
    '',
    '## The pack',
    'Send it as submit_module’s `pack`, matching this JSON Schema:',
    '',
    PACK_SCHEMA,
    '',
    '## The checks',
    `Run every check below before you call submit_module, and send the results together as \`submission\` in the same call. These checks run on the server and need no answer from you: ${listServerCheckIds()}. A check you leave out fails, so answer all of them.`,
    '',
    'submission must match this JSON Schema:',
    '',
    SUBMISSION_SCHEMA,
    '',
    ...listAgentChecks()
  ].join('\n');
}

export function listGlossaryTerms(earlierModules: PlannedModule[]): GlossaryTerm[] {
  return earlierModules.flatMap((earlier) =>
    (earlier.pack.glossary ?? []).map((term) =>
      term.taughtInParent ? term : { ...term, taughtIn: term.taughtIn ?? earlier.plan.id }
    )
  );
}
