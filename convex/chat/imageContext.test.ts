import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { streamText } from 'ai';

import { renderStoredMessage } from '../lib/chatHistory';
import { buildStoredImagePart, toImageFilePart } from '../lib/chatImages';
import { pythonGeneratorsCourse } from '../lib/fixtures/pythonGenerators';
import { buildChatContext, CONTEXT_BUDGETS, IMAGE_CHARACTERS } from './context';
import { listRecentImageIds, selectRecentTurns } from './context';
import { fakeChatModel } from './fake';
import { buildChatPrompt } from './model';

import type { ModelMessage } from 'ai';
import type { ChatImageContent, StoredChatRow } from '../lib/types';
import type { CourseSource } from '../player/types';
import type { ChatContextInput, ChatPrompt } from './types';

const source: CourseSource = {
  title: pythonGeneratorsCourse.pack.title,
  tagline: pythonGeneratorsCourse.pack.tagline,
  summary: pythonGeneratorsCourse.pack.summary,
  map: pythonGeneratorsCourse.map,
  modules: pythonGeneratorsCourse.pack.modules
};

const graphImage: ChatImageContent = {
  imageId: 'image-graph',
  mediaType: 'image/jpeg',
  bytes: new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3])
};

const sketchImage: ChatImageContent = {
  imageId: 'image-sketch',
  mediaType: 'image/png',
  bytes: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 4, 5])
};

function textRow(index: number, role: 'user' | 'assistant', text: string): StoredChatRow {
  return { id: `message-${index}`, role, parts: [{ type: 'text', text }], createdAt: index * 1000 };
}

function imageRow(index: number, text: string, images: ChatImageContent[]): StoredChatRow {
  const imageParts = images.map((image) =>
    buildStoredImagePart({ imageId: image.imageId, mediaType: image.mediaType, filename: `${image.imageId}.jpg` })
  );
  const textParts = text ? [{ type: 'text', text }] : [];
  return { id: `message-${index}`, role: 'user', parts: [...imageParts, ...textParts], createdAt: index * 1000 };
}

function input(history: StoredChatRow[], images: ChatImageContent[]): ChatContextInput {
  return {
    course: source,
    request: null,
    pane: { moduleId: 'iterator-protocol', sectionId: '' },
    mastery: [],
    attempts: [],
    explainBacks: [],
    memory: null,
    history,
    images
  };
}

function listImageParts(message: ModelMessage | undefined) {
  if (!message || typeof message.content === 'string') return [];
  return message.content.filter((part) => part.type === 'file');
}

function buildPrompt(history: StoredChatRow[], images: ChatImageContent[]): ChatPrompt {
  return buildChatPrompt(buildChatContext(input(history, images)));
}

describe('images in the recent turns', () => {
  it('sends every image in the window as a real image part with its bytes', () => {
    const history = [
      imageRow(1, 'what does this graph show?', [graphImage]),
      textRow(2, 'assistant', 'It shows memory staying flat.'),
      imageRow(3, 'and my sketch?', [sketchImage])
    ];
    const context = buildChatContext(input(history, [graphImage, sketchImage]));
    assert.deepEqual(listImageParts(context.messages[0]), [toImageFilePart(graphImage)]);
    assert.deepEqual(listImageParts(context.messages[2]), [toImageFilePart(sketchImage)]);
    assert.deepEqual(listRecentImageIds(history), ['image-graph', 'image-sketch']);
  });

  it('sends an image-only message as the image alone', () => {
    const context = buildChatContext(input([imageRow(1, '', [graphImage])], [graphImage]));
    assert.deepEqual(context.messages, [{ role: 'user', content: [toImageFilePart(graphImage)] }]);
  });

  it('drops an image that fell out of the window, which then lives on only in rolling memory', () => {
    const longTurn = 'x'.repeat(CONTEXT_BUDGETS.recentTurns / 2);
    const oldImageRow = imageRow(1, 'look at this', [graphImage]);
    const history = [
      oldImageRow,
      textRow(2, 'assistant', longTurn),
      textRow(3, 'user', longTurn),
      textRow(4, 'assistant', 'ok')
    ];
    assert.deepEqual(listRecentImageIds(history), []);
    const context = buildChatContext(input(history, []));
    assert.ok(context.messages.every((message) => listImageParts(message).length === 0));
    assert.equal(context.summaryUntil, 3000);
    const captions = new Map([['image-graph', 'A line chart of memory use that stays flat.']]);
    assert.equal(
      renderStoredMessage(oldImageRow, captions),
      '[Image the learner shared: A line chart of memory use that stays flat.]\nlook at this'
    );
    assert.equal(renderStoredMessage(oldImageRow), '[Image the learner shared: image-graph.jpg]\nlook at this');
  });
});

describe('the recent turns budget with images', () => {
  it('is 24,000 tokens, and each image costs 1,600 tokens', () => {
    assert.equal(CONTEXT_BUDGETS.recentTurns, 24000 * 4);
    assert.equal(IMAGE_CHARACTERS, 1600 * 4);
  });

  it('counts text characters plus a fixed cost per image, never the bytes', () => {
    const bigImage = { ...graphImage, bytes: new Uint8Array(500000) };
    const recent = selectRecentTurns([imageRow(1, 'two pages', [bigImage, sketchImage])], CONTEXT_BUDGETS.recentTurns);
    assert.equal(recent.characters, 'two pages'.length + 2 * IMAGE_CHARACTERS);
    assert.equal(recent.images, 2);
  });

  it('lets images push older text out of the window', () => {
    const text = 'y'.repeat(CONTEXT_BUDGETS.recentTurns - 3 * IMAGE_CHARACTERS);
    const history = [textRow(1, 'user', 'first'), textRow(2, 'assistant', text), imageRow(3, '', [graphImage])];
    assert.equal(selectRecentTurns(history, CONTEXT_BUDGETS.recentTurns).olderCount, 0);
    const moreImages = [...history.slice(0, 2), imageRow(3, '', [graphImage, sketchImage, graphImage, sketchImage])];
    assert.equal(selectRecentTurns(moreImages, CONTEXT_BUDGETS.recentTurns).olderCount, 2);
  });

  it('logs the image count with the recent turns', () => {
    const context = buildChatContext(input([imageRow(1, 'see', [graphImage, sketchImage])], [graphImage]));
    const recentTurns = context.parts.find((part) => part.name === 'recentTurns');
    assert.equal(recentTurns?.images, 2);
  });
});

describe('the cached prefix with an image in history', () => {
  it('stays identical across two turns, bytes included', () => {
    const firstHistory = [imageRow(1, 'what is this?', [graphImage]), textRow(2, 'assistant', 'A graph.')];
    const first = buildPrompt([...firstHistory, textRow(3, 'user', 'why flat?')], [graphImage]);
    const secondHistory = [...firstHistory, textRow(3, 'user', 'why flat?'), textRow(4, 'assistant', 'Lazy.')];
    const second = buildPrompt([...secondHistory, textRow(5, 'user', 'and then?')], [graphImage]);
    assert.deepEqual(second.instructions, first.instructions);
    const strip = (message: ModelMessage) => ({ role: message.role, content: message.content });
    assert.deepEqual(second.messages.slice(0, 2).map(strip), first.messages.slice(0, 2).map(strip));
    assert.deepEqual(listImageParts(second.messages[0]), [toImageFilePart(graphImage)]);
  });
});

describe('the fake chat model with images', () => {
  it('says how many images reached the model call', async () => {
    const prompt = buildPrompt([imageRow(1, 'what is this?', [graphImage, sketchImage])], [graphImage, sketchImage]);
    const stream = streamText({ model: fakeChatModel(), ...prompt });
    assert.match(await stream.text, /^I see 2 image\(s\)\./);
  });

  it('says nothing about images on a text turn after one', async () => {
    const history = [imageRow(1, 'what is this?', [graphImage]), textRow(2, 'assistant', 'A graph.')];
    const prompt = buildPrompt([...history, textRow(3, 'user', 'why?')], [graphImage]);
    const stream = streamText({ model: fakeChatModel(), ...prompt });
    assert.doesNotMatch(await stream.text, /I see/);
  });
});
