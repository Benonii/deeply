import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEEPLY_BRAND } from '../engine/theme';
import { fadeColor, readColors } from './palette';

const HEX_COLOR = /^#[0-9a-f]{6}([0-9a-f]{2})?$/i;

describe('readColors', () => {
  it('gives only colours a phone can draw, in light and dark', () => {
    for (const scheme of ['light', 'dark'] as const) {
      for (const [name, color] of Object.entries(readColors(DEEPLY_BRAND, scheme)))
        assert.match(color, HEX_COLOR, `${scheme} ${name}`);
    }
  });

  it('uses the Deeply colour when a course colour is not a plain hex colour', () => {
    const brand = { ...DEEPLY_BRAND, colors: { ...DEEPLY_BRAND.colors, fg: 'oklch(0.2 0 0)' } };
    assert.match(readColors(brand, 'light').ink, HEX_COLOR);
  });
});

describe('fadeColor', () => {
  it('adds the opacity as two hex digits', () => {
    assert.equal(fadeColor('#2f6fed', 0.1), '#2f6fed1a');
    assert.equal(fadeColor('#2f6fed', 0), '#2f6fed00');
  });
});
