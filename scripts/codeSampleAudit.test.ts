import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { iteratorProtocolModule, writingGeneratorsModule } from '../convex/lib/fixtures/pythonGeneratorsModules.ts';
import { auditModule } from './codeSampleAudit.ts';

import type { CodeBlock, ModulePack } from '../convex/lib/courseSchema.ts';

const auditPack = (pack: ModulePack) => auditModule({ courseSlug: 'python-generators', moduleNumber: pack.n, pack });

const sampleIn = (variants: CodeBlock['variants']): ModulePack => ({
  ...iteratorProtocolModule,
  sections: [
    {
      id: 'samples',
      title: 'Samples',
      blocks: [
        {
          type: 'code',
          title: 'Count down',
          lang: 'python',
          runnable: 'python',
          code: 'for number in range(2, 0, -1):\n    print(number)',
          expectedOutput: '2\n1\n',
          variants
        }
      ]
    }
  ]
});

describe('audit:code-samples', () => {
  it('passes an existing course whose samples ship in Python only', async () => {
    assert.deepEqual(await auditPack(iteratorProtocolModule), []);
    assert.deepEqual(await auditPack(writingGeneratorsModule), []);
  });

  it('runs every runnable language a sample ships in and passes when all agree', async () => {
    const failures = await auditPack(
      sampleIn([
        {
          lang: 'javascript',
          runnable: 'javascript',
          code: 'for (let number = 2; number > 0; number -= 1) console.log(number);',
          expectedOutput: '2\n1\n'
        }
      ])
    );
    assert.deepEqual(failures, []);
  });

  it('blocks a sample whose TypeScript version raises', async () => {
    const failures = await auditPack(
      sampleIn([
        {
          lang: 'typescript',
          runnable: 'typescript',
          code: 'const limit: number = 2;\nfor (let number = limit; number > 0; number -= 1) console.log(numbr);',
          expectedOutput: '2\n1\n'
        }
      ])
    );
    assert.equal(failures.length, 1);
    assert.equal(failures[0].where, 'samples/Count down (typescript)');
    assert.equal(failures[0].shouldBlockPublishing, true);
    assert.match(failures[0].message, /ReferenceError: numbr is not defined/);
  });

  it('passes a sample whose TypeScript version prints what the Python one does', async () => {
    const failures = await auditPack(
      sampleIn([
        {
          lang: 'typescript',
          runnable: 'typescript',
          code: 'const limit: number = 2;\nfor (let number = limit; number > 0; number -= 1) console.log(number);',
          expectedOutput: '2\n1\n'
        }
      ])
    );
    assert.deepEqual(failures, []);
  });

  it('blocks a sample whose second language raises, and names that language', async () => {
    const failures = await auditPack(
      sampleIn([{ lang: 'javascript', runnable: 'javascript', code: 'undefinedCounter.next();', expectedOutput: '' }])
    );
    assert.equal(failures.length, 1);
    assert.equal(failures[0].where, 'samples/Count down (javascript)');
    assert.equal(failures[0].shouldBlockPublishing, true);
    assert.match(failures[0].message, /ReferenceError/);
  });
});
