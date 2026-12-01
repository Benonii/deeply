import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { termOrderCheck } from './checks/termOrder/check';
import { hmacTaughtEarlier, termOrderExamples } from './checks/termOrder/examples';
import { toCourseRequestView } from './courseRequests';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { pythonGeneratorsMap } from './lib/fixtures/pythonGeneratorsMap';
import { secretStorageMap } from './lib/fixtures/secretStorageMap';
import { lintLessonV2 } from './lib/lessonLint';
import { PARENT_ANCHOR, seedParentCourse } from './lib/subCourseParent.fixture';
import { toKnownGlossaryTerms } from './lib/subCourseParents';
import { describeCourseRequest, summarizeCourseRequest } from './mcp/format';
import { buildModuleBrief } from './mcp/moduleBrief';
import { startSubCourse } from './subCourses';

import type { Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { GlossaryTerm, ModulePack } from './lib/courseSchema';
import type { ParentCourseView, ParentTaughtTerm } from './lib/types';

const owner = 'user-owner';

async function startFromParent(context: MutationCtx): Promise<Id<'courseRequests'>> {
  const { chatId } = await seedParentCourse(context, owner);
  const outcome = await startSubCourse(context, owner, {
    parentChatId: chatId,
    topic: 'StopIteration and generator exits',
    anchor: PARENT_ANCHOR
  });
  if (outcome.kind !== 'started') throw new Error(`Expected a started sub-course, got ${outcome.kind}`);
  return outcome.requestId;
}

async function readView(context: MutationCtx, requestId: Id<'courseRequests'>) {
  const request = await context.db.get(requestId);
  if (!request) throw new Error('Missing request');
  return toCourseRequestView(context, request);
}

async function readParentView(): Promise<ParentCourseView> {
  const { context } = createMemoryDatabase();
  const view = await readView(context, await startFromParent(context));
  if (!view.parent) throw new Error('Expected a parent on the request view');
  return view.parent;
}

const parentIterator: ParentTaughtTerm = {
  id: 'iterator',
  term: 'iterator',
  definition: 'An object whose __next__() returns the next item.',
  moduleId: 'iterator-protocol',
  moduleNumber: 1
};

const lessonUsing = (glossary: GlossaryTerm[]): ModulePack => ({
  id: 'iterator-protocol',
  n: 1,
  title: 'Running out',
  kicker: 'How a stream says it is empty',
  minutes: 10,
  summary: 'What happens when there is nothing left to read.',
  schemaVersion: 2,
  conceptIds: ['iterable', 'iterator'],
  glossary: [{ id: 'iterable', term: 'iterable', definition: 'An object you can hand to iter().' }, ...glossary],
  sections: [
    {
      id: 'running-out',
      title: 'Running out',
      conceptIds: ['iterable'],
      blocks: [{ type: 'p', text: 'Each [[iterable]] hands out an [[iterator]] that you can drain.' }]
    }
  ]
});

const lintWithParent = (glossary: GlossaryTerm[]) =>
  lintLessonV2(lessonUsing(glossary), pythonGeneratorsMap, { parentTerms: [parentIterator] });

describe('the sub-course request view', () => {
  it('carries the parent title, the anchor and the terms the parent taught up to the anchor', async () => {
    const parent = await readParentView();
    assert.equal(parent.title, 'Python generators, Deeply');
    assert.equal(parent.courseId, 'python-generators');
    assert.deepEqual(parent.anchor, {
      moduleId: 'iterator-protocol',
      moduleNumber: 1,
      moduleTitle: 'The iterator protocol',
      sectionId: 'running-out',
      sectionTitle: parent.anchor.sectionTitle,
      quote: PARENT_ANCHOR.quote
    });
    assert.ok(parent.anchor.sectionTitle);
    assert.deepEqual(
      parent.knownTerms.map((term) => `${term.id}@${term.moduleNumber}`),
      ['iterable@1', 'iterator@1', 'stopiteration@1']
    );
    assert.deepEqual(
      parent.taughtConcepts.map((concept) => concept.name),
      ['iterable', 'iterator']
    );
  });

  it('leaves the parent empty on a request that is not a sub-course', async () => {
    const { context } = createMemoryDatabase();
    const { courseId } = await seedParentCourse(context, owner);
    const request = await context.db
      .query('courseRequests')
      .withIndex('by_course', (indexRange) => indexRange.eq('courseId', courseId))
      .first();
    if (!request) throw new Error('Missing seeded request');
    assert.equal((await toCourseRequestView(context, request)).parent, null);
  });

  it('tells the course builder about the parent in start_course and course_status text', async () => {
    const { context } = createMemoryDatabase();
    const view = await readView(context, await startFromParent(context));
    const text = describeCourseRequest(view);
    assert.match(text, /Sub-course of: Python generators, Deeply \(parent course python-generators\)/);
    assert.match(text, /Started from: module 1, "The iterator protocol", section "[^"]+" of the parent course/);
    assert.match(text, /Quote it started from: "The iterator raises StopIteration/);
    assert.match(
      text,
      /Terms the parent already taught \(3\):\n- \[\[iterable\]\] iterable: .+ \(taughtInParent: iterator-protocol, parent module 1\)/
    );
    assert.match(text, /Concepts the parent already taught: iterable \(module 1\), iterator \(module 1\)\./);
    assert.doesNotMatch(text, /module limit|2 to 3 modules/);
    assert.match(summarizeCourseRequest(view), /\(sub-course of Python generators, Deeply\)$/);
  });

  it('puts the parent terms in the module brief', async () => {
    const parent = await readParentView();
    const [firstPlan] = pythonGeneratorsMap.modules;
    if (!firstPlan) throw new Error('Missing plan');
    const brief = buildModuleBrief({ map: pythonGeneratorsMap, plan: firstPlan, earlierModules: [], parent });
    assert.match(brief, /## The parent course\nThis is a sub-course of "Python generators, Deeply"/);
    assert.match(brief, /sets taughtInParent to the parent module id/);
    assert.match(
      brief,
      /- \[\[stopiteration\]\] StopIteration: .+ \(taughtInParent: iterator-protocol, parent module 1\)/
    );
  });

  it('keeps a parent term an earlier sub-course module copied out of the terms that module taught', async () => {
    const parent = await readParentView();
    const [firstPlan, secondPlan] = pythonGeneratorsMap.modules;
    if (!firstPlan || !secondPlan) throw new Error('Missing plans');
    const copiedParentTerm = { ...parentIterator, taughtInParent: 'iterator-protocol' };
    const earlierPack = { ...lessonUsing([copiedParentTerm]), id: firstPlan.id };
    const brief = buildModuleBrief({
      map: pythonGeneratorsMap,
      plan: secondPlan,
      earlierModules: [{ plan: firstPlan, pack: earlierPack }],
      parent
    });
    assert.match(brief, /- \[\[iterable\]\] iterable: .+ \(taughtIn: iterator-protocol\)/);
    assert.doesNotMatch(brief, /- \[\[iterator\]\] iterator: .+ \(taughtIn: iterator-protocol\)/);
    assert.match(brief, /- \[\[iterator\]\] iterator: .+ \(taughtInParent: iterator-protocol, parent module 1\)/);
  });
});

describe('known terms from the parent course', () => {
  it('passes term-order for an abbreviation the parent taught, which fails without it', async () => {
    const parentHmac: ParentTaughtTerm = { ...hmacTaughtEarlier, moduleId: 'encryption-primitives', moduleNumber: 2 };
    const parent = { knownTerms: [parentHmac] } as ParentCourseView;
    const run = (termsTaughtEarlier: GlossaryTerm[]) =>
      termOrderCheck.run({ pack: termOrderExamples.bareAbbreviation, map: secretStorageMap, termsTaughtEarlier });
    assert.equal((await run([])).pass, false);
    assert.equal((await run(toKnownGlossaryTerms(parent))).pass, true);
  });

  it('accepts a parent term whose glossary entry links back to the parent module', () => {
    assert.deepEqual(lintWithParent([{ ...parentIterator, taughtInParent: 'iterator-protocol' }]), []);
  });

  it('asks for the link back when a parent term has a plain glossary entry', () => {
    assert.deepEqual(lintWithParent([{ id: 'iterator', term: 'iterator', definition: 'A cursor.' }]), [
      'module iterator-protocol: glossary term iterator: the parent course taught it in module 1, so set taughtInParent to "iterator-protocol"'
    ]);
  });

  it('asks for a glossary entry when a parent term is marked without one', () => {
    assert.deepEqual(lintWithParent([]), [
      'module iterator-protocol: [[iterator]] has no glossary entry; the parent course taught it in module 1, so set taughtInParent to "iterator-protocol" on its entry'
    ]);
  });

  it('rejects taughtInParent on a term the parent never taught', () => {
    const errors = lintLessonV2(
      lessonUsing([{ id: 'iterator', term: 'iterator', definition: 'A cursor.', taughtInParent: 'iterator-protocol' }]),
      pythonGeneratorsMap
    );
    assert.deepEqual(errors, [
      'module iterator-protocol: glossary term iterator sets taughtInParent, but the parent course did not teach it before this sub-course'
    ]);
  });
});
