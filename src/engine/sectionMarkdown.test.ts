import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { writeSectionMarkdown } from './sectionMarkdown';

import type { Block } from '../../convex/lib/courseSchema';

const code = 'def keypair():\n    return 1, 2\n\nprint(keypair())';

const blocks: Block[] = [
  { type: 'p', text: 'A [[sealed-box|sealed box]] hides the sender. See [[aead::authenticated encryption]].' },
  { type: 'h3', text: 'Roles' },
  { type: 'list', items: ['The key store makes the key.', 'The web server seals the `message`.'] },
  { type: 'code', lang: 'python', code, runnable: 'python', note: 'Prints the pair.' },
  { type: 'callout', kind: 'warn', text: 'The sender cannot decrypt.' },
  { type: 'check', q: 'Who opens it?', options: ['Store', 'Server'], answer: 0, explain: 'The store.' },
  { type: 'list', ordered: true, items: ['Seal', 'Store'] }
];

describe('section markdown for simplify', () => {
  it('writes each block as markdown the simplified view can render again', () => {
    assert.equal(
      writeSectionMarkdown(blocks),
      [
        'A sealed box hides the sender. See aead.',
        '### Roles',
        '- The key store makes the key.\n- The web server seals the `message`.',
        `\`\`\`python run=python\n${code}\n\`\`\``,
        'Prints the pair.',
        '**Gotcha:** The sender cannot decrypt.',
        '1. Seal\n2. Store'
      ].join('\n\n')
    );
  });
});
