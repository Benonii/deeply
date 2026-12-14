import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { FAKE_BRIEF } from '../chat/fakeReplies';
import { listBriefProblems, normalizeBriefDraft } from './briefs';

describe('listBriefProblems', () => {
  it('accepts a five minute brief with two web sources', () => {
    assert.deepEqual(listBriefProblems(normalizeBriefDraft(FAKE_BRIEF)), []);
  });

  it('asks for more words when the body is a one-line answer', () => {
    const problems = listBriefProblems({ ...FAKE_BRIEF, body: 'Too short.' });
    assert.match(problems.join(' '), /has 2 words/);
  });

  it('refuses a brief with no sources from the web', () => {
    const problems = listBriefProblems({ ...FAKE_BRIEF, sources: [] });
    assert.match(problems.join(' '), /different pages/);
  });

  it('refuses a source that is not an https link', () => {
    const sources = [...FAKE_BRIEF.sources, { title: 'Local', url: 'http://plain.example.com' }];
    assert.match(listBriefProblems({ ...FAKE_BRIEF, sources }).join(' '), /not https links: http:\/\/plain/);
  });

  it('counts the same page twice as one source', () => {
    const first = FAKE_BRIEF.sources[0];
    if (!first) throw new Error('The fixture brief needs a source.');
    const normalized = normalizeBriefDraft({ ...FAKE_BRIEF, sources: [first, { ...first, title: ' Again ' }] });
    assert.equal(normalized.sources.length, 1);
    assert.match(listBriefProblems(normalized).join(' '), /different pages/);
  });

  it('accepts a brief written from the person own material with no sources', () => {
    assert.deepEqual(listBriefProblems({ ...FAKE_BRIEF, sources: [] }, 'material'), []);
  });

  it('drops a heading that repeats the title at the top of the body', () => {
    const normalized = normalizeBriefDraft({ ...FAKE_BRIEF, body: `# ${FAKE_BRIEF.title}\n\n${FAKE_BRIEF.body}` });
    assert.equal(normalized.body, FAKE_BRIEF.body.trim());
  });
});
