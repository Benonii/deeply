import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { iteratorProtocolModule } from '../lib/fixtures/pythonGeneratorsModules';
import { COURSE_OWNER, LEARNER_COURSE_ID, seedEditableCourse } from './courseEdits.fixture';
import { readCourseEditView, readEditTarget, saveCourseEdit, undoCourseEdit } from './editRows';
import { hashPack } from './history';
import { splitSection } from './sectionSplit';

import type { Id } from '../_generated/dataModel';
import type { ModulePack } from '../lib/courseSchema';
import type { SeededCourse } from './courseEdits.fixture';
import type { SaveEditResult } from './types';

const changedQuestionId = 'iterator-protocol/running-out/1';

function rewordFirstQuestion(pack: ModulePack, prompt: string): ModulePack {
  return {
    ...pack,
    sections: pack.sections.map((section) => ({
      ...section,
      blocks: section.blocks.map((block) => (block.type === 'check' ? { ...block, q: prompt } : block))
    }))
  };
}

function renameModule(pack: ModulePack, kicker: string): ModulePack {
  return { ...pack, kicker };
}

function readFirstPack(seeded: SeededCourse): ModulePack {
  return seeded.listRows('courseModules')[0]?.pack as ModulePack;
}

async function readStoredPack(seeded: SeededCourse): Promise<ModulePack> {
  const target = await readEditTarget(seeded.context, COURSE_OWNER, LEARNER_COURSE_ID);
  const stored = target?.modules.find((courseModule) => courseModule.pack.id === 'iterator-protocol');
  if (!stored) throw new Error('module missing');
  return stored.pack;
}

async function saveEdit(seeded: SeededCourse, pack: ModulePack, ownerId = COURSE_OWNER): Promise<SaveEditResult> {
  const basePackHash = hashPack(await readStoredPack(seeded));
  return saveCourseEdit(seeded.context, {
    ownerId,
    courseId: seeded.courseId,
    moduleNumber: 1,
    basePackHash,
    pack,
    tool: 'fix_quiz_question',
    reason: 'The question asked about the wrong cursor.'
  });
}

function expectSaved(saved: SaveEditResult): string {
  if (saved.kind !== 'saved') throw new Error(`Expected a saved edit, got ${saved.problem}`);
  return saved.editId;
}

async function seedAnswers(seeded: SeededCourse) {
  const { db } = seeded.context;
  for (const checkId of [`check:${changedQuestionId}`, 'check:writing-generators/why-memory-stays-flat/3'])
    await db.insert('quickCheckAnswers', {
      userId: COURSE_OWNER,
      courseId: LEARNER_COURSE_ID,
      moduleId: checkId.split(':')[1].split('/')[0],
      checkId,
      choice: 1,
      isCorrect: true,
      updatedAt: 1
    });
  await db.insert('quizAttempts', {
    chatId: 'chats:1' as Id<'chats'>,
    courseId: LEARNER_COURSE_ID,
    moduleId: 'iterator-protocol',
    answers: [{ questionId: changedQuestionId, conceptId: 'iterator', choice: 1, isCorrect: true }],
    scoreByConcept: { iterator: { correct: 1, total: 1 } },
    completedAt: 1
  });
}

describe('saving a checked edit', () => {
  it('stores the new pack, keeps the previous one and logs the edit', async () => {
    const seeded = await seedEditableCourse();
    const edited = renameModule(iteratorProtocolModule, 'The two calls behind every for loop');
    const editId = expectSaved(await saveEdit(seeded, edited));
    const [row] = seeded.listRows('courseModules');
    assert.deepEqual(row?.pack, edited);
    assert.deepEqual(row?.previousPacks, [iteratorProtocolModule]);
    const [edit] = seeded.listRows('courseEdits');
    assert.equal(edit?._id, editId);
    assert.equal(edit?.courseId, seeded.courseId);
    assert.equal(edit?.moduleId, 'iterator-protocol');
    assert.equal(edit?.tool, 'fix_quiz_question');
    assert.equal(edit?.reason, 'The question asked about the wrong cursor.');
    assert.equal(edit?.status, 'saved');
    assert.equal(typeof edit?.createdAt, 'number');
  });

  it('refuses an edit from someone who does not own the course, and saves nothing', async () => {
    const seeded = await seedEditableCourse();
    const saved = await saveEdit(seeded, renameModule(iteratorProtocolModule, 'Other'), 'user-stranger');
    assert.deepEqual(saved, { kind: 'refused', problem: 'Only the course owner can edit it.' });
    assert.deepEqual(seeded.listRows('courseModules')[0]?.pack, iteratorProtocolModule);
    assert.equal(seeded.listRows('courseEdits').length, 0);
    assert.equal(await readEditTarget(seeded.context, 'user-stranger', LEARNER_COURSE_ID), null);
  });

  it('refuses to save over a module that changed while the edit was being checked', async () => {
    const seeded = await seedEditableCourse();
    const staleHash = hashPack(iteratorProtocolModule);
    expectSaved(await saveEdit(seeded, renameModule(iteratorProtocolModule, 'First')));
    const saved = await saveCourseEdit(seeded.context, {
      ownerId: COURSE_OWNER,
      courseId: seeded.courseId,
      moduleNumber: 1,
      basePackHash: staleHash,
      pack: renameModule(iteratorProtocolModule, 'Second'),
      tool: 'rewrite_section',
      reason: 'Clearer.'
    });
    assert.equal(saved.kind, 'refused');
    assert.equal(seeded.listRows('courseEdits').length, 1);
  });

  it('keeps saved answers to unchanged questions and drops answers to the changed one', async () => {
    const seeded = await seedEditableCourse();
    await seedAnswers(seeded);
    expectSaved(await saveEdit(seeded, rewordFirstQuestion(iteratorProtocolModule, 'What does list(walker) return?')));
    assert.deepEqual(
      seeded.listRows('quickCheckAnswers').map((row) => row.checkId),
      ['check:writing-generators/why-memory-stays-flat/3']
    );
    const [attempt] = seeded.listRows('quizAttempts');
    assert.deepEqual(attempt?.answers, []);
    assert.deepEqual(attempt?.scoreByConcept, {});
  });

  it('moves saved answers with a question that a split moves unchanged, and back again on undo', async () => {
    const seeded = await seedEditableCourse();
    await seedAnswers(seeded);
    const build = splitSection(
      { pack: iteratorProtocolModule, sectionId: 'running-out' },
      { moveBlocks: [2, 3], newTitle: 'Reading it twice', reason: 'Too long.' }
    );
    if (build.kind !== 'built') throw new Error(build.problem);
    const editId = expectSaved(await saveEdit(seeded, build.pack));
    const movedQuestionId = 'iterator-protocol/reading-it-twice/0';
    const listCheckIds = () => seeded.listRows('quickCheckAnswers').map((row) => row.checkId);
    const readAttempt = () => seeded.listRows('quizAttempts')[0];
    assert.ok(listCheckIds().includes(`check:${movedQuestionId}`));
    assert.deepEqual(readAttempt()?.answers, [
      { questionId: movedQuestionId, conceptId: 'iterator', choice: 1, isCorrect: true }
    ]);
    assert.deepEqual(readAttempt()?.scoreByConcept, { iterator: { correct: 1, total: 1 } });

    await undoCourseEdit(seeded.context, COURSE_OWNER, editId);
    assert.ok(listCheckIds().includes(`check:${changedQuestionId}`));
    assert.equal(seeded.listRows('quickCheckAnswers').length, 2);
  });

  it('keeps every saved answer when no question changed', async () => {
    const seeded = await seedEditableCourse();
    await seedAnswers(seeded);
    expectSaved(await saveEdit(seeded, renameModule(iteratorProtocolModule, 'New kicker')));
    assert.equal(seeded.listRows('quickCheckAnswers').length, 2);
    assert.deepEqual(seeded.listRows('quizAttempts')[0]?.answers, [
      { questionId: changedQuestionId, conceptId: 'iterator', choice: 1, isCorrect: true }
    ]);
  });
});

describe('undoing an edit', () => {
  it('restores the previous pack and marks the edit undone', async () => {
    const seeded = await seedEditableCourse();
    const editId = expectSaved(await saveEdit(seeded, renameModule(iteratorProtocolModule, 'Edited')));
    assert.deepEqual(await readCourseEditView(seeded.context, COURSE_OWNER, editId), {
      status: 'saved',
      undo: { kind: 'ready' }
    });
    assert.deepEqual(await undoCourseEdit(seeded.context, COURSE_OWNER, editId), { kind: 'undone' });
    const [row] = seeded.listRows('courseModules');
    assert.deepEqual(row?.pack, iteratorProtocolModule);
    assert.deepEqual(row?.previousPacks, []);
    assert.equal(seeded.listRows('courseEdits')[0]?.status, 'undone');
    assert.equal((await readCourseEditView(seeded.context, COURSE_OWNER, editId))?.undo.kind, 'done');
  });

  it('refuses an older edit while a newer one stands, then undoes them in order', async () => {
    const seeded = await seedEditableCourse();
    const olderId = expectSaved(await saveEdit(seeded, renameModule(iteratorProtocolModule, 'Older')));
    const newerId = expectSaved(await saveEdit(seeded, renameModule(iteratorProtocolModule, 'Newer')));
    assert.deepEqual(await undoCourseEdit(seeded.context, COURSE_OWNER, olderId), {
      kind: 'refused',
      note: 'A newer edit changed this module. Undo that one first.'
    });
    assert.equal(readFirstPack(seeded).kicker, 'Newer');
    assert.deepEqual(await undoCourseEdit(seeded.context, COURSE_OWNER, newerId), { kind: 'undone' });
    assert.equal(readFirstPack(seeded).kicker, 'Older');
    assert.deepEqual(await undoCourseEdit(seeded.context, COURSE_OWNER, olderId), { kind: 'undone' });
    assert.deepEqual(seeded.listRows('courseModules')[0]?.pack, iteratorProtocolModule);
  });

  it('refuses someone who does not own the course', async () => {
    const seeded = await seedEditableCourse();
    const editId = expectSaved(await saveEdit(seeded, renameModule(iteratorProtocolModule, 'Edited')));
    assert.equal((await undoCourseEdit(seeded.context, 'user-stranger', editId)).kind, 'refused');
    assert.equal(await readCourseEditView(seeded.context, 'user-stranger', editId), null);
    assert.equal(seeded.listRows('courseEdits')[0]?.status, 'saved');
  });

  it('drops answers given to the edited question when the old question comes back', async () => {
    const seeded = await seedEditableCourse();
    const editId = expectSaved(await saveEdit(seeded, rewordFirstQuestion(iteratorProtocolModule, 'Reworded?')));
    await seedAnswers(seeded);
    await undoCourseEdit(seeded.context, COURSE_OWNER, editId);
    assert.deepEqual(
      seeded.listRows('quickCheckAnswers').map((row) => row.checkId),
      ['check:writing-generators/why-memory-stays-flat/3']
    );
  });
});
