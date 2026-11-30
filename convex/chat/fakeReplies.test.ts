import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { GLOSSARY_HEADING } from './contextLayers';
import { buildFakeCourseAnswer } from './fakeReplies';

const contextText = `<course-brief>\nCourse: Python generators\n\n${GLOSSARY_HEADING}\n- [[iterator]] iterator: hands out values\n</course-brief>\n\n<pane>The course pane is closed.</pane>`;

describe('the fake course answer', () => {
  it('shows bold, a list, code and both kinds of mark, so rendering can be checked', () => {
    const answer = buildFakeCourseAnswer(contextText, 'what is this?');
    assert.match(answer, /\*\*From the course\.\*\*/);
    assert.match(answer, /^- You asked: what is this\?$/m);
    assert.match(answer, /`no module`/);
    assert.match(answer, /```text\n/);
    assert.match(answer, /\[\[iterator\|iterator\]\]/);
    assert.match(answer, /\[\[fixture model::[^\]]+\]\]/);
  });
});
