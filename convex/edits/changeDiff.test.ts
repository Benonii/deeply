import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { diffBlocks, findFirstChangedIndex } from './blockDiff';
import { countSentenceChanges, summarizeChange, summarizeSectionChange } from './changeSummary';
import { diffProse } from './proseDiff';
import { diffLines, diffSequence, diffWords } from './textDiff';

import type { CardBlock, CodeSampleChange, QuizQuestionChange } from './types';

const location = { moduleId: 'keys', sectionId: 'hkdf', blockIndex: 2 };

const paragraph = (text: string): CardBlock => ({ type: 'p', text });

const code = (text: string): CardBlock => ({ type: 'code', text });

const opening = paragraph('Once you have one strong secret, you usually need several keys.');

const middle = paragraph(
  'HKDF follows an extract-then-expand design with two stages. The second stage expands a key into more keys.'
);

const closing = paragraph('The label you pass in makes each output key purpose-bound.');

const sample = [
  'def hkdf_expand(key, label, length):',
  '    output = b""',
  '    block = b""',
  '    counter = 1',
  '    while len(output) < length:',
  '        block = hmac.new(key, block + label + bytes([counter]), hashlib.sha256).digest()',
  '        output += block',
  '        counter += 1',
  '    return output[:length]'
].join('\n');

describe('diffSequence', () => {
  it('keeps the longest common run and marks the rest added or removed', () => {
    const steps = diffSequence(['a', 'b', 'c', 'd'], ['a', 'x', 'c', 'd', 'e']);
    assert.deepEqual(
      steps.map((step) => `${step.mark}:${step.entry}`),
      ['same:a', 'removed:b', 'added:x', 'same:c', 'same:d', 'added:e']
    );
  });

  it('falls back to remove-then-add when the inputs are too large to compare', () => {
    const before = Array.from({ length: 2100 }, (_entry, index) => `old ${index}`);
    const after = Array.from({ length: 2100 }, (_entry, index) => `new ${index}`);
    const steps = diffSequence(['same', ...before], ['same', ...after]);
    assert.equal(steps.length, 4201);
    assert.equal(steps[1]?.mark, 'removed');
    assert.equal(steps.at(-1)?.mark, 'added');
  });
});

describe('diffWords', () => {
  it('marks an inserted word and a removed word inside an unchanged sentence', () => {
    assert.deepEqual(diffWords('The cursor stops at the end.', 'The cursor always stops at the very end.'), [
      { mark: 'same', text: 'The cursor ' },
      { mark: 'added', text: 'always ' },
      { mark: 'same', text: 'stops at the' },
      { mark: 'added', text: ' very' },
      { mark: 'same', text: ' end.' }
    ]);
    assert.deepEqual(diffWords('It raises StopIteration again.', 'It raises StopIteration.'), [
      { mark: 'same', text: 'It raises StopIteration' },
      { mark: 'removed', text: ' again' },
      { mark: 'same', text: '.' }
    ]);
  });

  it('shows a replaced phrase as one removal then one insertion, not word by word', () => {
    assert.deepEqual(diffWords('Keys are derived with a slow hash.', 'Keys are derived with HKDF.'), [
      { mark: 'same', text: 'Keys are derived with ' },
      { mark: 'removed', text: 'a slow hash' },
      { mark: 'added', text: 'HKDF' },
      { mark: 'same', text: '.' }
    ]);
  });

  it('keeps only a few words of context around a change in a long paragraph', () => {
    const lead = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen ';
    const tail = ' sixteen seventeen eighteen nineteen twenty twenty-one twenty-two twenty-three twenty-four and on';
    const pieces = diffWords(`${lead}old${tail}`, `${lead}new${tail}`);
    assert.equal(pieces[0]?.mark, 'skip');
    assert.deepEqual(pieces[1], { mark: 'same', text: 'eight nine ten eleven twelve thirteen fourteen fifteen ' });
    assert.deepEqual(pieces.slice(2, 4), [
      { mark: 'removed', text: 'old' },
      { mark: 'added', text: 'new' }
    ]);
    assert.equal(pieces.at(-1)?.mark, 'skip');
  });
});

describe('diffProse', () => {
  it('word-diffs a lightly edited sentence and swaps a rewritten one whole', () => {
    const pieces = diffProse(
      'Keys come from one secret. HKDF follows an extract-then-expand design with two modules. Labels keep them apart.',
      'Keys come from one secret. HKDF first uses HMAC to extract a key, then expands it. Labels keep them apart.'
    );
    assert.deepEqual(pieces, [
      { mark: 'same', text: 'Keys come from one secret. ' },
      { mark: 'removed', text: 'HKDF follows an extract-then-expand design with two modules. ' },
      { mark: 'added', text: 'HKDF first uses HMAC to extract a key, then expands it. ' },
      { mark: 'same', text: 'Labels keep them apart.' }
    ]);
    assert.deepEqual(diffProse('The cursor stops. It stays stopped.', 'The cursor always stops. It stays stopped.'), [
      { mark: 'same', text: 'The cursor ' },
      { mark: 'added', text: 'always ' },
      { mark: 'same', text: 'stops. It stays stopped.' }
    ]);
  });
});

describe('diffLines', () => {
  it('shows two lines of context around a changed line and folds the rest', () => {
    const after = sample.replace('    counter = 1', '    counter = 0');
    assert.deepEqual(diffLines(sample, after), [
      { mark: 'same', text: 'def hkdf_expand(key, label, length):' },
      { mark: 'same', text: '    output = b""' },
      { mark: 'same', text: '    block = b""' },
      { mark: 'removed', text: '    counter = 1' },
      { mark: 'added', text: '    counter = 0' },
      { mark: 'same', text: '    while len(output) < length:' },
      {
        mark: 'same',
        text: '        block = hmac.new(key, block + label + bytes([counter]), hashlib.sha256).digest()'
      },
      { mark: 'skip', count: 3 }
    ]);
  });

  it('shows a single unchanged line instead of folding it', () => {
    const lines = diffLines('a\nb\nc\nd\ne\nf\ng', 'A\nb\nc\nd\ne\nf\nG');
    assert.equal(
      lines.some((line) => line.mark === 'skip'),
      false
    );
  });
});

describe('diffBlocks', () => {
  it('collapses unchanged blocks, pairs a reworded paragraph and shows a new one as added', () => {
    const reworded = paragraph(
      'HKDF follows an extract-then-expand design with two stages. The second stage expands one key into as many keys as you need.'
    );
    const added = paragraph('The HMAC building block comes first.');
    const entries = diffBlocks([opening, middle, closing], [opening, reworded, added, closing]);
    assert.deepEqual(
      entries.map((entry) => entry.kind),
      ['unchanged', 'changed', 'added', 'unchanged']
    );
    const changed = entries[1];
    assert.equal(changed?.kind === 'changed' && changed.diff.kind, 'words');
    assert.deepEqual(entries[2], { kind: 'added', block: added });
  });

  it('diffs a changed code block by line and shows a dropped block as removed', () => {
    const entries = diffBlocks([opening, code(sample), closing], [code(sample.replace('= 1', '= 0'))]);
    assert.deepEqual(
      entries.map((entry) => entry.kind),
      ['removed', 'changed', 'removed']
    );
    const changed = entries[1];
    assert.equal(changed?.kind === 'changed' && changed.diff.kind, 'lines');
  });

  it('points at the first block the change touches', () => {
    assert.equal(findFirstChangedIndex([opening, middle, closing], [opening, middle, paragraph('New.'), closing]), 2);
    assert.equal(findFirstChangedIndex([opening, middle, closing], [opening, middle]), 1);
    assert.equal(findFirstChangedIndex([opening], [opening]), null);
  });
});

describe('the change summary', () => {
  it('counts changed, added and removed sentences', () => {
    assert.deepEqual(countSentenceChanges('One. Two. Three.', 'One. Two changed. Three. Four.'), {
      added: 1,
      removed: 0,
      changed: 1
    });
  });

  it('names the added blocks and the changed sentences of a rewrite', () => {
    const summary = summarizeSectionChange({
      titleBefore: 'HKDF',
      titleAfter: 'HKDF',
      before: [opening, middle, closing],
      after: [
        opening,
        paragraph('HKDF follows a two-step design. The second stage expands one key into as many keys as you need.'),
        paragraph('The HMAC building block comes first.'),
        closing
      ]
    });
    assert.equal(summary, 'Added 1 paragraph, changed 2 sentences');
  });

  it('counts every added paragraph and changed sentence across a longer rewrite', () => {
    const summary = summarizeSectionChange({
      titleBefore: 'HKDF',
      titleAfter: 'HKDF',
      before: [
        opening,
        paragraph('Extract mixes the salt in. Expand stretches the key. Each label gives a new key.'),
        paragraph('The salt can be public. The secret must stay hidden. The output length is up to you.'),
        closing
      ],
      after: [
        opening,
        paragraph('Extract mixes the salt into one key. Expand stretches that key. Each label gives its own key.'),
        paragraph('Salt is often public. The input secret must stay hidden. You choose the output length.'),
        paragraph('The extract step is one HMAC call.'),
        paragraph('The expand step is a loop of HMAC calls.'),
        closing
      ]
    });
    assert.equal(summary, 'Added 2 paragraphs, changed 6 sentences');
  });

  it('says a code sample was replaced when little of it is left, and names a renamed section', () => {
    const summary = summarizeSectionChange({
      titleBefore: 'HKDF',
      titleAfter: 'Deriving keys with HKDF',
      before: [opening, code(sample)],
      after: [opening, code('import hkdf\nprint(hkdf.derive(b"secret", b"label", 32).hex())')]
    });
    assert.equal(summary, 'Renamed the section, replaced the code sample');
  });

  it('describes a code fix by its lines and its printed output', () => {
    const change: CodeSampleChange = {
      kind: 'code',
      where: 'Keys · code sample 1',
      location,
      before: { lang: 'python', code: sample, expectedOutput: '32\n', note: null },
      after: { lang: 'python', code: sample.replace('= 1', '= 0'), expectedOutput: '31\n', note: null }
    };
    assert.equal(summarizeChange(change), 'Changed 1 line of the code sample, updated the printed output');
  });

  it('lists the quiz fields that changed', () => {
    const fields = {
      question: 'What does HKDF expand?',
      options: ['A key', 'A hash'],
      answer: 0,
      explanation: 'It expands a key.'
    };
    const change: QuizQuestionChange = {
      kind: 'quiz',
      where: 'Keys · quiz question 1',
      location,
      before: fields,
      after: { ...fields, options: ['A hash', 'A key'], answer: 1 }
    };
    assert.equal(summarizeChange(change), 'Changed the options and the right answer');
    assert.equal(
      summarizeChange({ ...change, after: { ...fields, options: ['One key', 'A hash'] } }),
      'Changed the options'
    );
    assert.equal(
      summarizeChange({ ...change, after: { ...fields, question: 'What does the expand stage make?', answer: 1 } }),
      'Changed the question and the right answer'
    );
  });
});
