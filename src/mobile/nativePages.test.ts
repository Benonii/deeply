import assert from 'node:assert/strict';
import { globSync, readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const APP_FOLDER = fileURLToPath(new URL('../app/', import.meta.url));

const FIRST_LINE = "import '@/mobile/installBrowserGlobals';";

const nativePages = globSync('**/page.native.tsx', { cwd: APP_FOLDER });

describe('native pages', () => {
  it('load the browser globals before anything that uses them', () => {
    assert.ok(nativePages.length > 0);
    for (const nativePage of nativePages) {
      const [firstLine] = readFileSync(`${APP_FOLDER}${nativePage}`, 'utf8').split('\n');
      assert.equal(firstLine, FIRST_LINE, nativePage);
    }
  });
});
