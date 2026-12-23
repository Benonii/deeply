import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { listForOwner, readForOwner } from './courseReads';
import { writeCourseReading, writeModuleReading, COURSE_MARKDOWN_MAX_LENGTH } from './mcp/courseReading';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';
import { pythonGeneratorsPack } from './lib/fixtures/pythonGenerators';

import type { Doc } from './_generated/dataModel';
import type { QueryCtx } from './_generated/server';
import type { CourseMarkdownSource, ModuleMarkdownSource, OwnedCourseSummary } from './lib/types';

const owner = 'user-owner';

type OwnerQuery<Input, Result> = (context: QueryCtx, input: Input) => Promise<Result>;

function readHandler<Input, Result>(registered: unknown): OwnerQuery<Input, Result> {
  return (registered as { _handler: OwnerQuery<Input, Result> })._handler;
}

const readCourse = readHandler<{ ownerId: string; slug: string }, CourseMarkdownSource | null>(readForOwner);
const listCourses = readHandler<{ ownerId: string }, OwnedCourseSummary[]>(listForOwner);

type ModuleRow = Omit<Doc<'courseModules'>, '_id' | '_creationTime' | 'courseId'>;

async function seedCourse(context: QueryCtx & { db: { insert: (table: string, row: object) => Promise<string> } }) {
  const [firstModule, secondModule] = pythonGeneratorsPack.modules;
  const courseId = await context.db.insert('courses', {
    slug: 'python-generators',
    ownerId: owner,
    topic: 'Python generators',
    kind: 'concept',
    status: 'ready',
    meta: { title: 'Python generators', tagline: 'Lazy values', summary: 'How generators pause.' }
  });
  const moduleRows: ModuleRow[] = [
    { n: 1, status: 'ready', outline: {}, pack: firstModule },
    {
      n: 2,
      status: 'writing',
      outline: { id: secondModule.id, title: secondModule.title, summary: secondModule.summary }
    }
  ];
  for (const moduleRow of moduleRows) await context.db.insert('courseModules', { courseId, ...moduleRow });
}

describe('course reads for the agent server', () => {
  it('reads an owned course as Markdown and refuses another owner', async () => {
    const { context } = createMemoryDatabase();
    await seedCourse(context as never);
    assert.equal(await readCourse(context as never, { ownerId: 'someone-else', slug: 'python-generators' }), null);
    const course = await readCourse(context as never, { ownerId: owner, slug: 'python-generators' });
    assert.ok(course);
    const markdown = writeCourseReading(course, 'python-generators');
    assert.ok(markdown.startsWith('# Python generators\n'));
    assert.match(markdown, new RegExp(`## Module 1: ${pythonGeneratorsPack.modules[0].title}`));
    assert.match(markdown, /## Module 2: .+\n\n.+\n\n\*Skipped: it is still being written\.\*/);
  });

  it('lists only the owner\u2019s courses with their ready module counts', async () => {
    const { context } = createMemoryDatabase();
    await seedCourse(context as never);
    assert.deepEqual(await listCourses(context as never, { ownerId: 'someone-else' }), []);
    const [summary] = await listCourses(context as never, { ownerId: owner });
    assert.deepEqual(
      { slug: summary.slug, ready: summary.readyModuleCount, total: summary.moduleCount },
      { slug: 'python-generators', ready: 1, total: 2 }
    );
  });

  it('reads one module, and names the modules when the number is wrong', async () => {
    const { context } = createMemoryDatabase();
    await seedCourse(context as never);
    const course = await readCourse(context as never, { ownerId: owner, slug: 'python-generators' });
    assert.ok(course);
    assert.match(writeModuleReading(course, 1) ?? '', /^# Python generators\n\n## Module 1: /);
    assert.equal(writeModuleReading(course, 9), null);
  });

  it('points a very large course at the one-module read', async () => {
    const { context } = createMemoryDatabase();
    await seedCourse(context as never);
    const course = await readCourse(context as never, { ownerId: owner, slug: 'python-generators' });
    assert.ok(course);
    const [firstModule] = course.modules;
    const longModule: ModuleMarkdownSource = { ...firstModule, summary: 'x'.repeat(COURSE_MARKDOWN_MAX_LENGTH + 1) };
    const reading = writeCourseReading({ ...course, modules: [longModule] }, 'python-generators');
    assert.match(reading, /read_course_module/);
    assert.ok(reading.length < 1000);
  });
});
