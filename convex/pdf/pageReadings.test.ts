import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readSlicePages } from './pageReadings';

import type { PDFPageText } from './types';

const FIRST_TEXT =
  'Ledger entries are written once and never changed, so every later balance can be checked against them.';

const SECOND_TEXT =
  'A settlement batch closes at midnight and every open transfer moves into the batch of the following day.';

const INVENTED_TEXT =
  'Most banks around the world abandoned this approach long ago because auditors found it confusing.';

const buildPage = (pageNumber: number, text: string): PDFPageText => ({
  pageNumber,
  printedLabel: null,
  lines: [text]
});

const PAGES = [buildPage(11, FIRST_TEXT), buildPage(12, SECOND_TEXT)];

const writePage = (position: number, text: string) => `=== PAGE ${position} ===\n${text}`;

function answerInTurn(...copies: string[]) {
  const prompts: string[] = [];
  const transcribe = async (prompt: string) => {
    prompts.push(prompt);
    return copies[prompts.length - 1] ?? '';
  };
  return { prompts, transcribe };
}

describe('readSlicePages', () => {
  it('keeps a copy that matches the file and numbers pages from the start of the whole file', async () => {
    const reader = answerInTurn([writePage(1, FIRST_TEXT), writePage(2, SECOND_TEXT)].join('\n'));
    const reading = await readSlicePages(PAGES, reader.transcribe);
    assert.deepEqual(
      reading.pages.map(({ pageNumber, text, isChecked }) => [pageNumber, text, isChecked]),
      [
        [11, FIRST_TEXT, true],
        [12, SECOND_TEXT, true]
      ]
    );
    assert.equal(reader.prompts.length, 1);
    assert.deepEqual(reading.rereadPages, []);
  });

  it('reads a wrong page again and names what was wrong', async () => {
    const reader = answerInTurn(
      [writePage(1, FIRST_TEXT), writePage(2, `${SECOND_TEXT} ${INVENTED_TEXT}`)].join('\n'),
      writePage(2, SECOND_TEXT)
    );
    const reading = await readSlicePages(PAGES, reader.transcribe);
    assert.equal(reading.pages[1].text, SECOND_TEXT);
    assert.deepEqual(reading.rereadPages, [12]);
    assert.deepEqual(reading.ownTextPages, []);
    assert.match(reader.prompts[1], /only page 2/);
    assert.match(reader.prompts[1], /banks around the world abandoned/);
  });

  it('falls back to the text in the file, with its figures, when the second copy is wrong too', async () => {
    const figureLine = '[Figure: Figure 1 | Two batches side by side.]';
    const wrongCopy = `${INVENTED_TEXT}\n${figureLine}`;
    const reader = answerInTurn(
      [writePage(1, FIRST_TEXT), writePage(2, wrongCopy)].join('\n'),
      writePage(2, wrongCopy)
    );
    const reading = await readSlicePages(PAGES, reader.transcribe);
    assert.equal(reading.pages[1].text, `${SECOND_TEXT}\n${figureLine}`);
    assert.deepEqual(reading.ownTextPages, [12]);
  });

  it('uses the text in the file when the model refuses to copy the page', async () => {
    const reading = await readSlicePages(PAGES, async () => '');
    assert.deepEqual(
      reading.pages.map(({ text }) => text),
      [FIRST_TEXT, SECOND_TEXT]
    );
    assert.deepEqual(reading.ownTextPages, [11, 12]);
  });

  it('keeps the copy of a scan and marks it as not checked', async () => {
    const reading = await readSlicePages([buildPage(3, '')], async () => writePage(1, FIRST_TEXT));
    assert.equal(reading.pages[0].text, FIRST_TEXT);
    assert.equal(reading.pages[0].isChecked, false);
    assert.deepEqual(reading.scannedPages, [3]);
    assert.deepEqual(reading.unreadablePages, []);
  });

  it('says so when a scan cannot be read at all', async () => {
    const reading = await readSlicePages([buildPage(3, '')], async () => '');
    assert.equal(reading.pages[0].text, '[unreadable page]');
    assert.deepEqual(reading.unreadablePages, [3]);
  });
});
