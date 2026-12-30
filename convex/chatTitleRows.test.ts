import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { adoptOwnerCourses, beginTurn, saveReply } from './chats';
import { readOpening, save } from './chat/titles';
import { publishCourse } from './coursePublish';
import { createMemoryDatabase } from './lib/memoryDatabase.fixture';

import type { ChatOpening } from './chat/types';
import type { Doc, Id } from './_generated/dataModel';
import type { MutationCtx } from './_generated/server';
import type { ChatTurn } from './lib/types';

const owner = 'user-owner';

const pastedCode =
  "import { fail, succeed } from 'result-kit';\nimport type { Bytes } from 'result-kit';\n\nwrapKey(secret);";

const pastedCodeTitle = "import { fail, succeed } from 'result-kit'; import type { Bytes } from 'result-…";

type Handler = (context: MutationCtx, input: object) => Promise<unknown>;

function run(registered: unknown, context: MutationCtx, input: object): Promise<unknown> {
  return (registered as { _handler: Handler })._handler(context, input);
}

async function startTurn(context: MutationCtx, text: string, turn: object = {}): Promise<Id<'chats'>> {
  const started = (await run(beginTurn, context, {
    ownerId: owner,
    text,
    quotes: [],
    imageIds: [],
    ...turn
  })) as ChatTurn;
  assert.ok(started.kind === 'started');
  return started.chatId;
}

function reply(context: MutationCtx, chatId: Id<'chats'>) {
  return run(saveReply, context, { ownerId: owner, chatId, parts: [{ type: 'text', text: 'This wraps a key.' }] });
}

async function readTitle(context: MutationCtx, chatId: Id<'chats'>): Promise<string | undefined> {
  return (await context.db.get(chatId))?.title;
}

function insertCourse(context: MutationCtx, fields: Partial<Doc<'courses'>> = {}) {
  return context.db.insert('courses', {
    slug: 'browser-crypto',
    ownerId: owner,
    topic: 'Browser Web Crypto API and byte encoding used in passkey-based secret wrapping and storage',
    kind: 'concept',
    status: 'ready',
    meta: { title: 'Browser crypto and bytes, Deeply' },
    moduleProgress: { total: 1, ready: 1, conceptCount: 1 },
    ...fields
  });
}

function insertCourseChat(context: MutationCtx, title: string) {
  return context.db.insert('chats', { ownerId: owner, title, courseId: 'browser-crypto', updatedAt: 1 });
}

describe('naming a chat after its first reply', () => {
  it('asks for a name and saves it in place of the first line', async () => {
    const { context, scheduledCalls } = createMemoryDatabase();
    const chatId = await startTurn(context, pastedCode);
    assert.equal(await readTitle(context, chatId), pastedCodeTitle);
    await reply(context, chatId);
    assert.deepEqual(scheduledCalls.at(-1)?.functionArguments, { chatId });
    const opening = (await run(readOpening, context, { chatId })) as ChatOpening | null;
    assert.equal(opening?.ownerId, owner);
    assert.match(String(opening?.text), /<user>\nimport \{ fail[\s\S]*<assistant>\nThis wraps a key\./);
    await run(save, context, { chatId, title: 'Wrapping a key' });
    assert.equal(await readTitle(context, chatId), 'Wrapping a key');
  });

  it('asks once, and asks again after the next reply when no name was saved', async () => {
    const { context, scheduledCalls } = createMemoryDatabase();
    const chatId = await startTurn(context, 'hi');
    await reply(context, chatId);
    await startTurn(context, 'how do bloom filters work', { chatId });
    await reply(context, chatId);
    assert.equal(scheduledCalls.length, 2);
    await run(save, context, { chatId, title: 'Bloom filters' });
    await reply(context, chatId);
    assert.equal(scheduledCalls.length, 2);
  });

  it('keeps a name the person chose, also when they choose it while the name is being written', async () => {
    const { context, scheduledCalls } = createMemoryDatabase();
    const chatId = await startTurn(context, pastedCode);
    await reply(context, chatId);
    await context.db.patch(chatId, { title: 'My key notes' });
    await run(save, context, { chatId, title: 'Wrapping a key' });
    await reply(context, chatId);
    assert.equal(await readTitle(context, chatId), 'My key notes');
    assert.equal(scheduledCalls.length, 1);
  });

  it('follows a first message that was edited before it got a reply', async () => {
    const { context, scheduledCalls } = createMemoryDatabase();
    const chatId = await startTurn(context, pastedCode);
    await startTurn(context, 'how do I wrap a key', { chatId, parentMessageId: null });
    assert.equal(await readTitle(context, chatId), 'how do I wrap a key');
    await reply(context, chatId);
    assert.equal(scheduledCalls.length, 1);
  });
});

describe('naming a chat after its course', () => {
  it('repairs an old chat that carries its first line or the long course topic', async () => {
    const { context } = createMemoryDatabase();
    await insertCourse(context);
    const chatId = await insertCourseChat(context, pastedCodeTitle);
    const parts = [{ type: 'text', text: pastedCode }];
    await context.db.insert('chatMessages', { chatId, role: 'user', parts, createdAt: 1 });
    await adoptOwnerCourses(context, owner);
    assert.equal(await readTitle(context, chatId), 'Browser crypto and bytes');
    await context.db.patch(chatId, {
      title: 'Browser Web Crypto API and byte encoding used in passkey-based secret wrapping …'
    });
    await adoptOwnerCourses(context, owner);
    assert.equal(await readTitle(context, chatId), 'Browser crypto and bytes');
  });

  it('keeps any other name', async () => {
    const { context } = createMemoryDatabase();
    await insertCourse(context);
    const chatId = await insertCourseChat(context, 'The long name I gave this chat about browser crypto myself');
    await adoptOwnerCourses(context, owner);
    assert.equal(await readTitle(context, chatId), 'The long name I gave this chat about browser crypto myself');
  });

  it('takes the course title when the course is published', async () => {
    const { context } = createMemoryDatabase();
    const topic = 'Block ciphers and stream ciphers: how they work and how they differ';
    const courseId = await insertCourse(context, { topic, status: 'writing', meta: { schemaVersion: 2 } });
    await context.db.insert('courseModules', { courseId, n: 1, status: 'ready', outline: {} });
    const chatId = await insertCourseChat(context, topic);
    const requestId = await context.db.insert('courseRequests', {
      ownerId: owner,
      topic,
      courseId,
      chatId,
      status: 'writing',
      stepsDone: [],
      origin: 'chat',
      updatedAt: 1
    });
    const text = { title: 'Block and stream ciphers', tagline: '', summary: '', brand: null };
    await run(publishCourse, context, { ownerId: owner, requestId, ...text });
    assert.equal(await readTitle(context, chatId), 'Block and stream ciphers');
  });
});
