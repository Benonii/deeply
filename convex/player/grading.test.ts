import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { resolveExplainBack } from './courseSource';
import { gradeExplainBack } from './grading';
import { buildGradeMessages, GRADE_SYSTEM, IMAGE_ONLY_ANSWER } from './prompts';

import type { FilePart } from 'ai';
import type { ActionCtx } from '../_generated/server';
import type { CourseSource } from './types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const subjectId = 'explainback:iterator-protocol/running-out/2';

const block = resolveExplainBack(source, subjectId);

const sketch: FilePart = { type: 'file', data: new Uint8Array([0x89, 0x50, 0x4e, 0x47]), mediaType: 'image/png' };

const request = { courseId: 'python-generators', subjectId, deviceId: 'device-1', userId: 'user-1' };

function buildActionContext(answer: string) {
  const actionContext = {
    runQuery: async () => ({ block, answer, isGraded: false }),
    runMutation: async () => ({ ok: true, retryAfter: 0, status: 'saved' })
  };
  return actionContext as unknown as ActionCtx;
}

describe('explain-back grading with images', () => {
  it('sends the images to the grader after the prompt text', () => {
    assert.ok(block);
    const [message] = buildGradeMessages(block, 'It raises StopIteration.', [sketch]);
    assert.equal(message?.role, 'user');
    assert.ok(Array.isArray(message?.content));
    const content = Array.isArray(message?.content) ? message.content : [];
    assert.equal(content[0]?.type, 'text');
    assert.deepEqual(content.slice(1), [sketch]);
  });

  it('tells the grader an image-only answer is in the images', () => {
    assert.ok(block);
    const [message] = buildGradeMessages(block, '', [sketch]);
    const content = Array.isArray(message?.content) ? message.content : [];
    const text = content[0]?.type === 'text' ? content[0].text : '';
    assert.match(text, new RegExp(`<learner-answer>\\n${IMAGE_ONLY_ANSWER}\\n</learner-answer>`));
    assert.match(GRADE_SYSTEM, /An answer can be images only\./);
  });

  it('passes the images through the grader model call', async () => {
    const previous = process.env.PLAYER_FAKE;
    process.env.PLAYER_FAKE = '1';
    try {
      const outcome = await gradeExplainBack(buildActionContext(''), request, [sketch]);
      assert.equal(outcome.result.status, 'graded');
      assert.ok(outcome.points.length > 0);
      assert.ok(outcome.points.every((point) => point.note.endsWith('The fixture got 1 image(s).')));
    } finally {
      process.env.PLAYER_FAKE = previous;
    }
  });
});
