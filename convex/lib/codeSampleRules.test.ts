import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { lintCodeSamples } from './codeSampleRules';
import { iteratorProtocolModule, writingGeneratorsModule } from './fixtures/pythonGeneratorsModules';

import type { Block, CodeBlock, CodeVariant, ModulePack, Section } from './courseSchema';

const pythonSample: CodeBlock = {
  type: 'code',
  title: 'Count down',
  lang: 'python',
  runnable: 'python',
  code: 'for number in range(3, 0, -1):\n    print(number)',
  expectedOutput: '3\n2\n1\n',
  note: 'A simplified version. The closing In production section shows the real thing.'
};

const typescriptVersion: CodeVariant = {
  lang: 'typescript',
  runnable: 'typescript',
  code: 'for (let number = 3; number > 0; number -= 1) console.log(number);',
  expectedOutput: '3\n2\n1\n'
};

const bilingualSample: CodeBlock = { ...pythonSample, variants: [typescriptVersion] };

const productionSection: Section = {
  id: 'in-production',
  title: 'In production',
  blocks: [
    { type: 'code', lang: 'python', code: 'import logging', variants: [{ lang: 'typescript', code: 'import pino;' }] },
    {
      type: 'compare',
      head: ['Gap', 'This course', 'Production'],
      rows: [['Errors', 'crashes', 'retries and logs']]
    }
  ]
};

const moduleWith = (blocks: Block[], extraSections: Section[] = []): ModulePack => ({
  ...iteratorProtocolModule,
  sections: [{ id: 'samples', title: 'Samples', blocks }, ...extraSections]
});

const lintAlone = (pack: ModulePack) => lintCodeSamples({ pack, earlierPacks: [], isClosingModule: false });

describe('code sample languages', () => {
  it('passes a sample that ships in Python and TypeScript', () => {
    assert.deepEqual(lintAlone(moduleWith([bilingualSample])), []);
  });

  it('fails a new Python-only sample and names the missing language', () => {
    const errors = lintAlone(moduleWith([pythonSample]));
    assert.equal(errors.length, 1);
    assert.match(errors[0], /ships in python only; add a typescript version under variants/);
  });

  it('accepts ts as TypeScript and an extra language when the topic calls for it', () => {
    const withSql: CodeBlock = {
      ...pythonSample,
      variants: [
        { lang: 'ts', runnable: 'typescript', code: typescriptVersion.code },
        { lang: 'sql', code: 'SELECT 3;' }
      ]
    };
    assert.deepEqual(lintAlone(moduleWith([withSql])), []);
  });

  it('fails a TypeScript version that is not runnable, since nothing would check it', () => {
    const unchecked: CodeBlock = { ...pythonSample, variants: [{ lang: 'typescript', code: typescriptVersion.code }] };
    assert.match(lintAlone(moduleWith([unchecked])).join('\n'), /the typescript version has no runnable/);
  });

  it('fails a sample with the same language twice', () => {
    const doubled: CodeBlock = {
      ...bilingualSample,
      variants: [typescriptVersion, { lang: 'ts', runnable: 'typescript', code: '1' }]
    };
    assert.match(lintAlone(moduleWith([doubled])).join('\n'), /has two typescript versions/);
  });

  it('leaves code that is not runnable alone', () => {
    const snippet: Block = { type: 'code', lang: 'bash', code: 'ls' };
    assert.deepEqual(lintAlone(moduleWith([snippet, bilingualSample])), []);
  });
});

describe('simplified sample note', () => {
  it('fails the course first sample when its note does not point at the production section', () => {
    const withoutNote: CodeBlock = { ...bilingualSample, note: 'Prints three numbers.' };
    assert.match(lintAlone(moduleWith([withoutNote])).join('\n'), /first, so its note must say it is a simplified/);
  });

  it('asks nothing of the first sample in a later module', () => {
    const withoutNote: CodeBlock = { ...bilingualSample, note: undefined };
    const errors = lintCodeSamples({
      pack: moduleWith([withoutNote]),
      earlierPacks: [writingGeneratorsModule],
      isClosingModule: false
    });
    assert.deepEqual(errors, []);
  });
});

describe('closing production section', () => {
  const lintClosing = (pack: ModulePack) =>
    lintCodeSamples({ pack, earlierPacks: [writingGeneratorsModule], isClosingModule: true });

  it('passes a last module that ends with an In production section with code and a compare table', () => {
    assert.deepEqual(lintClosing(moduleWith([bilingualSample], [productionSection])), []);
  });

  it('fails a last module that has no closing In production section', () => {
    assert.match(lintClosing(moduleWith([bilingualSample])).join('\n'), /last section must be titled "In production"/);
  });

  it('fails an In production section that names no gaps', () => {
    const withoutCompare: Section = { ...productionSection, blocks: productionSection.blocks.slice(0, 1) };
    assert.match(
      lintClosing(moduleWith([bilingualSample], [withoutCompare])).join('\n'),
      /needs a compare block that names each gap/
    );
  });

  it('asks for no production section in a course without runnable samples', () => {
    const prose: Block = { type: 'p', text: 'No code here.' };
    const errors = lintCodeSamples({ pack: moduleWith([prose]), earlierPacks: [], isClosingModule: true });
    assert.deepEqual(errors, []);
  });
});
