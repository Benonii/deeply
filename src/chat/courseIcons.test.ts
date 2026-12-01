import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Database, KeyRound, Lock, Zap } from 'lucide-react';
import { readCourseIcon } from './courseIcons';

test('a course title picks the icon for its subject', () => {
  assert.equal(readCourseIcon('OAuth 2.1 from scratch'), KeyRound);
  assert.equal(readCourseIcon('AES-GCM internals'), Lock);
  assert.equal(readCourseIcon('How prompt caching works'), Zap);
  assert.equal(readCourseIcon('How Postgres indexes work'), Database);
});

test('a title with no known subject has no icon, so the row shows its first letter', () => {
  assert.equal(readCourseIcon('Why the sky looks blue at noon'), null);
});
