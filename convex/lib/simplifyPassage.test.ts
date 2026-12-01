import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { normalizePassage, restoreCodeBlocks } from './simplifyPassage';

const sealingCode = [
  'import hashlib, secrets',
  '',
  'P = 2**521 - 1  # a known prime',
  '',
  'def keypair():',
  '    sk = secrets.randbelow(P - 2) + 1',
  '    return sk, pow(3, sk, P)'
].join('\n');

const source = [
  'Public-key encryption separates locking from unlocking.',
  '',
  "- Alice needs only Bob's public key.",
  '- A sealed box does not identify the sender.',
  '',
  "A web server seals a user's API key for the key store:",
  '',
  `\`\`\`python run=python\n${sealingCode}\n\`\`\``
].join('\n');

describe('simplify passage format', () => {
  it('keeps line breaks, list lines and code indentation when normalizing', () => {
    const normalized = normalizePassage(`  ${source}   \n\n\n\n`);
    assert.equal(normalized, source);
    assert.match(normalized, /\n {4}sk = secrets/);
    assert.match(normalized, /\n- A sealed box/);
  });

  it('puts the original code back when the model rewrote or reflowed it', () => {
    const rewritten = [
      'You can lock without being able to unlock.',
      '',
      "A web server locks a user's API key for the key store:",
      '',
      '```python\nimport hashlib, secrets\nP = 2**521 - 1\ndef keypair(): sk = secrets.randbelow(P - 2) + 1\n```'
    ].join('\n');
    const restored = restoreCodeBlocks(source, rewritten);
    assert.ok(restored.includes(`\`\`\`python run=python\n${sealingCode}\n\`\`\``));
    assert.ok(restored.startsWith('You can lock without being able to unlock.'));
  });

  it('leaves the rewrite alone when the code block count changed', () => {
    const rewritten = 'No code here, only words.';
    assert.equal(restoreCodeBlocks(source, rewritten), rewritten);
  });
});
