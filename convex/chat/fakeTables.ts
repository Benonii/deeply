import { FIXTURE_NOTE } from './fakeReplies';

import type { ChatTable } from '../lib/types';

export const FAKE_TABLE_FOLLOW_UP = `Pick by how many times you need to read the values. ${FIXTURE_NOTE}`;

export const FAKE_TABLE: ChatTable = {
  title: 'Three ways to hand out values in Python',
  caption: 'A generator is the usual first choice for a long stream.',
  columns: ['Option', 'Pros', 'Cons'],
  rows: [
    [
      '**Generator**',
      'Holds one value at a time, so memory stays flat',
      'Can be read only [[once::a used-up generator gives no more values]], and has no `len()`'
    ],
    ['**List**', 'Can be read again, sorted and indexed with `values[0]`', 'Every value sits in memory at once'],
    ['**Iterator class**', 'Can restart and keep extra state', 'More code to write and test']
  ]
};

export const FAKE_COMPARISON_TABLE: ChatTable = {
  title: 'Python containers and streams compared',
  columns: ['Type', 'Order', 'Repeats', 'Lookup time', 'Best for'],
  rows: [
    ['`list`', 'Keeps insertion order', 'Allowed', 'Checks every value', 'Ordered items you change often'],
    ['`tuple`', 'Keeps insertion order', 'Allowed', 'Checks every value', 'A fixed group, like a coordinate'],
    ['`set`', 'No order', 'Removed', 'One step on average', 'Testing whether a value is present'],
    ['`dict`', 'Keeps insertion order', 'Keys are unique', 'One step on average', 'Finding a value by its key'],
    ['Generator', 'The order it yields', 'Allowed']
  ]
};
