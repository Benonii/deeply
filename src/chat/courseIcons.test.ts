import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Database, KeyRound, Lock, Sigma, Zap } from 'lucide-react';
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

test('a sub-course never shares its parent course icon', () => {
  const parentTitle = 'How split custody secret storage works';
  assert.equal(readCourseIcon(parentTitle), Lock);
  assert.equal(readCourseIcon('Shamir secret sharing math', parentTitle), Sigma);
  assert.equal(readCourseIcon('Key ceremonies in practice', parentTitle), KeyRound);
  assert.equal(readCourseIcon('Secret rotation basics', parentTitle), null);
});
