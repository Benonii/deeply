import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { changeShellText } from './androidShell.ts';

const change = { file: 'build.gradle.kts', find: 'compileSdk = 35', replacement: 'compileSdk = 36' };

describe('changeShellText', () => {
  it('changes the one place it names and keeps dollar signs as they are', () => {
    const replacement = 'compileSdk = 36 // $& $1';
    assert.equal(changeShellText('a compileSdk = 35 b', { ...change, replacement }), `a ${replacement} b`);
  });

  it('stops the build when the framework no longer writes that text, or writes it twice', () => {
    assert.throws(() => changeShellText('compileSdk = 37', change), /should hold this once/);
    assert.throws(() => changeShellText('compileSdk = 35 compileSdk = 35', change), /should hold this once/);
  });
});
