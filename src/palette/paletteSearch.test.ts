import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Search } from 'lucide-react';

import { readNextPosition, searchPaletteGroups } from './paletteSearch';

import type { PaletteEntry } from '../types';

function createEntry(title: string, keywords?: string): PaletteEntry {
  return { id: title, title, keywords, Icon: Search, run: () => {} };
}

const GROUPS = [
  { title: 'Chats', entries: [createEntry('Baking bread at home'), createEntry('Home network basics')] },
  { title: 'Actions', entries: [createEntry('Switch to dark mode', 'theme night'), createEntry('New chat')] }
];

function listFoundTitles(searchText: string): string[] {
  return searchPaletteGroups(GROUPS, searchText).flatMap(({ entries }) => entries.map(({ title }) => title));
}

describe('searchPaletteGroups', () => {
  it('puts a title that starts with the words first', () => {
    assert.deepEqual(listFoundTitles('home'), ['Home network basics', 'Baking bread at home']);
  });

  it('puts the group with the closest match first', () => {
    assert.deepEqual(listFoundTitles('new'), ['New chat']);
    assert.equal(searchPaletteGroups(GROUPS, 'switch')[0]?.title, 'Actions');
  });

  it('finds words in any order, any case and with extra spaces', () => {
    assert.deepEqual(listFoundTitles('  BREAD   baking '), ['Baking bread at home']);
  });

  it('finds an action by another name for it', () => {
    assert.deepEqual(listFoundTitles('theme'), ['Switch to dark mode']);
  });

  it('finds nothing for words that appear nowhere', () => {
    assert.deepEqual(searchPaletteGroups(GROUPS, 'how do vaccines work'), []);
  });
});

describe('readNextPosition', () => {
  it('wraps around at both ends', () => {
    assert.equal(readNextPosition(2, 1, 3), 0);
    assert.equal(readNextPosition(0, -1, 3), 2);
    assert.equal(readNextPosition(0, 1, 0), 0);
  });
});
