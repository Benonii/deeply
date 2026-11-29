import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkNames } from './checkNames.ts';

const fixtureRoot = fileURLToPath(new URL('./checkNames.fixtures', import.meta.url));

const { problems, uncovered } = checkNames({
  root: fixtureRoot,
  projects: ['tsconfig.json'],
  directories: ['.'],
  excludedPaths: [],
  exceptions: { 'own.ts': ['cfg'] }
});

const found = (file: string) =>
  problems.filter((problem) => problem.file === file).map(({ line, name }) => `${line} ${name}`);

test('every fixture file belongs to the fixture project', () => {
  assert.deepEqual(uncovered, []);
});

test('imported names, library member access and external contract keys are not flagged', () => {
  assert.deepEqual(found('library.ts'), []);
});

test('names declared in our own code are flagged', () => {
  assert.deepEqual(found('own.ts'), ['5 e', '6 msg', '8 tmp', '9 err', '10 tmp', '16 n', '18 idx']);
});

test('an excepted property name is skipped only as a property', () => {
  assert.ok(!found('own.ts').includes('2 cfg'));
});

test('problems carry a suggestion', () => {
  const message = problems.find((problem) => problem.name === 'msg');
  assert.match(message?.problem ?? '', /use message/);
});
