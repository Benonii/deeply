import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { COURSE_OWNER, LEARNER_COURSE_ID } from '../edits/courseEdits.fixture';
import { createEditActionContext, seedEditableCourse } from '../edits/courseEdits.fixture';
import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { buildCourseEditTools, describeOutcomeForModel, readCourseEditScope } from './courseEditTools';
import { buildChatTools } from './tools';

import type { Id } from '../_generated/dataModel';
import type { CourseEditOutcome, CourseEditScope } from '../edits/types';
import type { ModulePack, ModuleQuizQuestion } from '../lib/courseSchema';
import type { SeededCourse } from '../edits/courseEdits.fixture';
import type { ChatTurnData } from './types';

const openRunningOut: CourseEditScope = {
  learnerCourseId: LEARNER_COURSE_ID,
  moduleId: 'iterator-protocol',
  sectionId: 'running-out'
};

const reason = 'The learner asked for this change.';

const toolCall = { toolCallId: 'call-1', messages: [] };

const unrolledLoop = (numbers: string) =>
  `numbers = [${numbers}]\nwalker = iter(numbers)\nfor _ in numbers:\n    print(next(walker))\ntry:\n    next(walker)\nexcept StopIteration:\n    print('exhausted')`;

function buildTools(seeded: SeededCourse, scope: CourseEditScope = openRunningOut) {
  return buildCourseEditTools({ actionContext: createEditActionContext(seeded), ownerId: COURSE_OWNER, scope });
}

type EditTools = ReturnType<typeof buildTools>;

async function callTool<Name extends keyof EditTools>(
  tools: EditTools,
  name: Name,
  input: Parameters<NonNullable<EditTools[Name]['execute']>>[0]
): Promise<CourseEditOutcome> {
  const execute = tools[name].execute as unknown as (
    input: unknown,
    options: typeof toolCall
  ) => Promise<CourseEditOutcome>;
  return execute(input, toolCall);
}

function expectSaved(outcome: CourseEditOutcome) {
  if (outcome.kind !== 'saved') throw new Error(`Expected a saved edit, got ${outcome.notes.join(' | ')}`);
  return outcome;
}

function expectRefused(outcome: CourseEditOutcome) {
  if (outcome.kind !== 'refused') throw new Error('Expected a refused edit');
  return outcome;
}

function readStoredModule(seeded: SeededCourse, moduleId: string): ModulePack {
  const row = seeded.listRows('courseModules').find((candidate) => (candidate.pack as ModulePack).id === moduleId);
  return row?.pack as ModulePack;
}

describe('the course edit tools', () => {
  it('rewrite_section saves a rewrite that passes the checks', async () => {
    const seeded = await seedEditableCourse();
    const saved = expectSaved(
      await callTool(buildTools(seeded), 'rewrite_section', {
        blocks: [
          {
            type: 'p',
            text: 'An [[iterator]] cannot tell you how much is left. When the stream is empty, next() raises [[stopiteration|StopIteration]], and it keeps raising it on every later call, so an exhausted cursor never restarts.'
          },
          { type: 'keep', block: 2 },
          { type: 'keep', block: 3 }
        ],
        reason
      })
    );
    assert.equal(saved.moduleId, 'iterator-protocol');
    assert.equal(saved.reason, reason);
    assert.equal(saved.summary, 'Changed 2 sentences, removed 1 sentence');
    assert.equal(saved.moduleNumber, 1);
    assert.equal(saved.change.kind, 'section');
    assert.equal(seeded.listRows('courseEdits')[0]?.tool, 'rewrite_section');
  });

  it('add_example saves a runnable example once its printed output is right', async () => {
    const seeded = await seedEditableCourse();
    const saved = expectSaved(
      await callTool(buildTools(seeded), 'add_example', {
        blocks: [
          { type: 'p', text: 'A range runs out the same way: its cursor stops after the last number.' },
          {
            type: 'code',
            lang: 'python',
            runnable: 'python',
            code: unrolledLoop('1, 2'),
            expectedOutput: '1\n2\nexhausted\n'
          }
        ],
        reason
      })
    );
    assert.equal(saved.summary, 'Added 1 paragraph and 1 code sample');
    const blocks = readStoredModule(seeded, 'iterator-protocol').sections[1]?.blocks ?? [];
    assert.deepEqual(
      blocks.map((block) => block.type),
      ['p', 'p', 'code', 'check', 'explainback']
    );
  });

  it('fix_code_sample saves a fixed sample whose output matches what it prints', async () => {
    const seeded = await seedEditableCourse();
    const saved = expectSaved(
      await callTool(buildTools(seeded), 'fix_code_sample', {
        sample: 1,
        code: unrolledLoop('10, 20'),
        expectedOutput: '10\n20\nexhausted\n',
        reason
      })
    );
    assert.equal(saved.change.kind === 'code' && saved.change.before.expectedOutput, '10\n20\n30\nexhausted\n');
    assert.match(saved.summary, /^Changed 4 lines of the code sample, updated the printed output$/);
  });

  it('fix_quiz_question saves a corrected question', async () => {
    const seeded = await seedEditableCourse();
    expectSaved(
      await callTool(buildTools(seeded), 'fix_quiz_question', {
        question: 1,
        currentWording: 'You call list(walker) on a cursor',
        prompt: 'A cursor has already handed out all three numbers. You call list(walker) on it. What do you get?',
        options: ['[10, 20, 30]', '[]', 'A StopIteration exception', 'None'],
        correctOption: 2,
        explanation:
          'list() calls next() once, gets StopIteration straight away, and returns the empty list it has built so far.',
        reason
      })
    );
    const [, runningOut] = readStoredModule(seeded, 'iterator-protocol').sections;
    assert.match(runningOut?.blocks[1]?.type === 'check' ? runningOut.blocks[1].q : '', /handed out all three/);
  });

  it('add_term saves a glossary entry with its first use marked, from any module', async () => {
    const seeded = await seedEditableCourse();
    const saved = expectSaved(
      await callTool(buildTools(seeded, { ...openRunningOut, moduleId: null, sectionId: null }), 'add_term', {
        term: 'comprehension',
        definition: 'A short Python expression that builds a list by looping over an iterable.',
        reason
      })
    );
    assert.equal(saved.moduleId, 'iterator-protocol');
    assert.equal(saved.summary, 'Added “comprehension” to the glossary and marked its first use');
    assert.equal(readStoredModule(seeded, 'iterator-protocol').glossary?.at(-1)?.id, 'comprehension');
  });
});

describe('what the model reads back from a saved edit', () => {
  it('gets the place, the summary and the reason, not the whole before and after', async () => {
    const seeded = await seedEditableCourse();
    const saved = expectSaved(
      await callTool(buildTools(seeded), 'fix_code_sample', {
        sample: 1,
        code: unrolledLoop('10, 20'),
        expectedOutput: '10\n20\nexhausted\n',
        reason
      })
    );
    const described = describeOutcomeForModel(saved);
    assert.equal(described.type, 'json');
    assert.deepEqual(described.type === 'json' && described.value, {
      kind: 'saved',
      where: saved.change.where,
      summary: saved.summary,
      reason
    });
  });
});

describe('a course edit that fails its checks', () => {
  it('saves nothing, returns the fix notes, and stops after two retries', async () => {
    const seeded = await seedEditableCourse();
    const tools = buildTools(seeded);
    const wrongOutput = { sample: 1, code: unrolledLoop('10, 20'), expectedOutput: '10\n20\n30\nexhausted\n', reason };
    const first = expectRefused(await callTool(tools, 'fix_code_sample', wrongOutput));
    assert.equal(first.triesLeft, 2);
    assert.match(first.notes.join('\n'), /code-runs: .*prints "10\\n20\\nexhausted\\n"/);
    assert.match(first.message, /Fix what the notes say and call the tool again\. 2 tries left/);
    assert.equal(expectRefused(await callTool(tools, 'fix_code_sample', wrongOutput)).triesLeft, 1);
    const third = expectRefused(await callTool(tools, 'fix_code_sample', wrongOutput));
    assert.equal(third.triesLeft, 0);
    assert.match(third.message, /Tell the person in one or two plain sentences what blocked the edit/);
    const fourth = expectRefused(
      await callTool(tools, 'fix_code_sample', { ...wrongOutput, expectedOutput: '10\n20\nexhausted\n' })
    );
    assert.deepEqual(fourth.notes, []);
    assert.equal(seeded.listRows('courseEdits').length, 0);
    assert.equal(readStoredModule(seeded, 'iterator-protocol').sections[0]?.blocks[1]?.type, 'code');
    assert.deepEqual(readStoredModule(seeded, 'iterator-protocol'), pythonGeneratorsCourse.pack.modules[0]);
  });

  it('refuses a glossary entry that leaves an earlier definition leaning on an untaught word', async () => {
    const seeded = await seedEditableCourse();
    const refused = expectRefused(
      await callTool(buildTools(seeded), 'add_term', {
        term: 'cursor',
        definition: 'The object that remembers where a loop has got to in a stream.',
        reason
      })
    );
    assert.match(refused.notes.join('\n'), /term-order: the popover for "iterable" uses "cursor"/);
    assert.equal(readStoredModule(seeded, 'iterator-protocol').glossary?.length, 3);
  });

  it('refuses a rewrite that uses a glossary word before the module teaches it', async () => {
    const seeded = await seedEditableCourse();
    const refused = expectRefused(
      await callTool(buildTools(seeded), 'rewrite_section', {
        section: 'two-calls',
        blocks: [
          {
            type: 'p',
            text: 'A for loop asks a list for a fresh cursor, then pulls items until it hears StopIteration.'
          },
          { type: 'keep', block: 2 },
          { type: 'keep', block: 3 }
        ],
        reason
      })
    );
    assert.match(refused.notes.join('\n'), /term-order/);
    assert.equal(seeded.listRows('courseEdits').length, 0);
  });
});

describe('an edit that makes a quick check repeat a quiz question of another module', () => {
  it('is refused with the note that names both questions', async () => {
    const seeded = await seedEditableCourse();
    const laterRow = seeded.listRows('courseModules').find((row) => row.n === 2);
    const later = readStoredModule(seeded, 'writing-generators');
    const prompt = 'A shop scanner has already read every barcode in the crate. What does the next call to next() do?';
    const options = ['Raises StopIteration', 'Returns None', 'Starts the crate again'];
    const quiz: ModuleQuizQuestion[] = [
      { id: 'crate', sectionId: later.sections[0].id, q: prompt, options, answer: 0, explain: 'Empty.' }
    ];
    await seeded.context.db.patch(laterRow?._id as Id<'courseModules'>, { pack: { ...later, quiz } });
    const refused = expectRefused(
      await callTool(buildTools(seeded), 'fix_quiz_question', {
        question: 1,
        currentWording: 'You call list(walker) on a cursor',
        prompt: prompt.replace('shop', 'store'),
        options,
        correctOption: 1,
        explanation: 'The stream is empty.',
        reason
      })
    );
    assert.match(refused.notes.join(), /quiz-repeats: Quick check 1 repeats quiz question 1 in module "Writing/);
    assert.equal(seeded.listRows('courseEdits').length, 0);
  });
});

describe('the scope of the course edit tools', () => {
  it('refuses a module edit when no module of the course is open in the pane', async () => {
    const seeded = await seedEditableCourse();
    const tools = buildTools(seeded, { ...openRunningOut, moduleId: null, sectionId: null });
    const refused = expectRefused(await callTool(tools, 'fix_code_sample', { code: 'print(1)', reason }));
    assert.match(refused.notes[0] ?? '', /No module of this course is open in the pane/);
  });

  it('refuses a course that belongs to someone else', async () => {
    const seeded = await seedEditableCourse();
    const tools = buildCourseEditTools({
      actionContext: createEditActionContext(seeded),
      ownerId: 'user-stranger',
      scope: openRunningOut
    });
    const refused = expectRefused(await callTool(tools, 'fix_code_sample', { sample: 1, code: 'print(1)', reason }));
    assert.deepEqual(refused.notes, ['This course cannot be edited from this chat.']);
    assert.equal(seeded.listRows('courseEdits').length, 0);
  });

  it('offers the tools only in the chat of a stored course with a concept map', () => {
    const turnData = {
      learnerCourseId: LEARNER_COURSE_ID,
      course: { ...pythonGeneratorsCourse.pack, map: pythonGeneratorsCourse.map },
      pane: { moduleId: 'iterator-protocol', sectionId: 'running-out' }
    } as unknown as ChatTurnData;
    assert.deepEqual(readCourseEditScope(turnData), openRunningOut);
    assert.equal(readCourseEditScope({ ...turnData, learnerCourseId: 'python-generators' }), null);
    assert.equal(readCourseEditScope({ ...turnData, course: { ...turnData.course, map: null } } as ChatTurnData), null);
    assert.equal(readCourseEditScope({ ...turnData, course: null }), null);
    const chatOnly = {
      actionContext: createEditActionContextStub(),
      userId: COURSE_OWNER,
      chatId: 'chat',
      course: null,
      pane: null,
      learnerCourseId: null
    };
    assert.equal('rewrite_section' in buildChatTools({ ...chatOnly, editScope: null }), false);
    const editable = buildChatTools({ ...chatOnly, editScope: openRunningOut });
    for (const name of ['rewrite_section', 'add_example', 'fix_code_sample', 'fix_quiz_question', 'add_term'])
      assert.equal(name in editable, true);
    assert.equal('add_module' in editable, false);
  });
});

function createEditActionContextStub() {
  return {} as Parameters<typeof buildChatTools>[0]['actionContext'];
}
