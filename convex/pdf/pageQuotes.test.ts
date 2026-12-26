import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { findQuote, listQuoteProblems, removeUnknownCitations } from './pageQuotes';
import { resolvePageQuotes, writePageNumbers } from './pageQuotes';

import type { ModulePack } from '../lib/courseSchema';
import type { PDFPageReading } from './types';

const buildPage = (pageNumber: number, text: string, isChecked = true): PDFPageReading => ({
  pageNumber,
  printedLabel: null,
  text,
  figures: [],
  ownText: isChecked ? text : '',
  isChecked
});

const PAGES = [
  buildPage(4, 'The pump stops when the pressure falls below two bars.\nThis protects the inner seal.'),
  buildPage(5, 'Operators must log every restart. The log is kept for “seven years” in the control room.'),
  buildPage(6, 'A scanned note about the spare valve in the north store.', false)
];

const buildPack = (text: string): Pick<ModulePack, 'sections' | 'quiz'> => ({
  sections: [{ id: 'pump', title: 'The pump', blocks: [{ type: 'p', text }] }]
});

describe('findQuote', () => {
  it('finds a quote across a line break and other quote marks', () => {
    const found = findQuote(
      { id: 'log', page: 5, quote: 'The log is kept for "seven years" in the control room' },
      PAGES
    );
    assert.deepEqual(found, { pageNumber: 5, isChecked: true });
    assert.ok(findQuote({ id: 'seal', page: 4, quote: 'below two bars. This protects the inner seal' }, PAGES));
  });

  it('corrects the page when the quote is on one other page', () => {
    const quotes = [{ id: 'restart', page: 4, quote: 'Operators must log every restart' }];
    assert.equal(resolvePageQuotes(quotes, PAGES).restart.page, 5);
  });

  it('refuses a quote that is on no page', () => {
    assert.equal(findQuote({ id: 'fake', page: 4, quote: 'The pump never stops during the night' }, PAGES), null);
  });

  it('marks a quote from a scan as not checked', () => {
    const quotes = [{ id: 'valve', page: 6, quote: 'the spare valve in the north store' }];
    assert.equal(resolvePageQuotes(quotes, PAGES).valve.isChecked, false);
  });
});

describe('listQuoteProblems', () => {
  it('accepts a claim whose quote is on its page', () => {
    const quotes = [{ id: 'low-pressure', page: 4, quote: 'stops when the pressure falls below two bars' }];
    assert.deepEqual(listQuoteProblems(buildPack('It stops at low pressure [^low-pressure].'), quotes, PAGES), []);
  });

  it('names a made up quote, a mark with no quote and a quote nobody uses', () => {
    const quotes = [
      { id: 'night-run', page: 4, quote: 'The pump never stops during the night' },
      { id: 'restart', page: 5, quote: 'Operators must log every restart' }
    ];
    const problems = listQuoteProblems(
      buildPack('It runs all night [^night-run]. It is loud [^noise].'),
      quotes,
      PAGES
    );
    assert.equal(problems.length, 3);
    assert.match(problems[0], /\[\^noise\] has no entry/);
    assert.match(problems[1], /"restart" is never used/);
    assert.match(problems[2], /"night-run" is not on page 4/);
  });
});

describe('writePageNumbers', () => {
  it('turns each mark into its page and drops a mark with no quote', () => {
    const pack = writePageNumbers(buildPack('Low pressure [^low-pressure]. Noise [^noise].'), {
      'low-pressure': { page: 4, quote: 'falls below two bars', isChecked: true }
    });
    assert.deepEqual(pack.sections[0].blocks[0], { type: 'p', text: 'Low pressure (p. 4). Noise.' });
  });
});

describe('removeUnknownCitations', () => {
  it('removes only the marks whose quote was not found', () => {
    const pack = removeUnknownCitations(
      buildPack('Low pressure [^low-pressure]. Noise [^noise].'),
      new Set(['low-pressure'])
    );
    assert.deepEqual(pack.sections[0].blocks[0], { type: 'p', text: 'Low pressure [^low-pressure]. Noise.' });
  });
});
