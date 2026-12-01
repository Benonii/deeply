import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { readPointInside } from './selectionScope';

const chatMessage = { left: 1055, top: 440, right: 1422, bottom: 740 };

describe('selection scope', () => {
  it('moves a drag released over the course pane back to the start of the same line in the reply', () => {
    assert.deepEqual(readPointInside({ x: 1000, y: 565 }, chatMessage), { x: 1056, y: 565 });
  });

  it('moves a drag released past the bottom of the reply onto its last line', () => {
    assert.deepEqual(readPointInside({ x: 1200, y: 820 }, chatMessage), { x: 1200, y: 739 });
  });

  it('leaves a point inside the reply where it is', () => {
    assert.deepEqual(readPointInside({ x: 1200, y: 565 }, chatMessage), { x: 1200, y: 565 });
  });
});
