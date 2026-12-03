import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COURSE_PALETTES, DEEPLY_BRAND, paintCourseBrand, readCoursePaletteIndex } from './brand';
import { makeBrandReadable } from './brandContrast';

import type { Brand } from './courseSchema';

const repoBrand: Brand = {
  ...DEEPLY_BRAND,
  name: 'Convex',
  colors: { ...DEEPLY_BRAND.colors, bg: '#1a1410', accent: '#ee342f' },
  shader: { kind: 'mesh', colors: ['#1a1410', '#ee342f'] }
};

test('painting a course keeps its own brand and swaps only the accents and header art', () => {
  const paintedBrand = paintCourseBrand(repoBrand, 'Convex', 1);
  assert.equal(paintedBrand?.colors.bg, '#1a1410');
  assert.equal(paintedBrand?.name, 'Convex');
  assert.deepEqual(
    {
      accent: paintedBrand?.colors.accent,
      accent2: paintedBrand?.colors.accent2,
      accent3: paintedBrand?.colors.accent3
    },
    COURSE_PALETTES[1]
  );
  assert.equal(paintedBrand?.shader, undefined);
});

test('a course with no stored brand gets the default brand in the chosen palette', () => {
  const paintedBrand = paintCourseBrand(undefined, 'Sourdough baking', 5);
  assert.equal(paintedBrand?.name, 'Sourdough baking');
  assert.equal(paintedBrand?.colors.accent, COURSE_PALETTES[5].accent);
});

test('a palette outside the approved set is refused', () => {
  assert.equal(paintCourseBrand(repoBrand, 'Convex', 6), null);
  assert.equal(paintCourseBrand(repoBrand, 'Convex', -1), null);
  assert.equal(paintCourseBrand(repoBrand, 'Convex', 1.5), null);
});

test('the chosen palette is read back from the brand the reader is shown', () => {
  for (const paletteIndex of COURSE_PALETTES.keys()) {
    const paintedBrand = paintCourseBrand(repoBrand, 'Convex', paletteIndex);
    assert.ok(paintedBrand);
    assert.equal(readCoursePaletteIndex(makeBrandReadable(paintedBrand)), paletteIndex);
  }
  assert.equal(readCoursePaletteIndex(makeBrandReadable(repoBrand)), -1);
});
