import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEEPLY_BRAND } from './brand';
import { makeBrandLight, measureContrast, measureLuminance } from './brandContrast';

import type { Brand } from './courseSchema';

const darkCourseBrand: Brand = {
  ...DEEPLY_BRAND,
  name: 'Split custody',
  colors: { ...DEEPLY_BRAND.colors, bg: '#06120f', accent: '#5eead4', accent2: '#fbbf24', accent3: '#a78bfa' },
  shader: { kind: 'dither', colors: ['#06120f', '#0b2a24'] }
};

test('the light variant of a dark course keeps accents readable on white', () => {
  const lightBrand = makeBrandLight(darkCourseBrand);
  assert.equal(lightBrand.colors.bg, '#ffffff');
  for (const accent of [lightBrand.colors.accent, lightBrand.colors.accent2, lightBrand.colors.accent3]) {
    assert.ok((measureContrast(accent, '#ffffff') ?? 0) >= 4.5, `${accent} is too faint on white`);
  }
  assert.ok((measureContrast(lightBrand.colors.fg, lightBrand.colors.bg) ?? 0) >= 7);
});

test('the light variant dithers with pale tints of the course colours', () => {
  const lightBrand = makeBrandLight(darkCourseBrand);
  const tints = lightBrand.shader?.colors.slice(1, -1) ?? [];
  assert.equal(tints.length, 3);
  for (const tint of tints) assert.ok((measureLuminance(tint) ?? 0) >= 0.45, `${tint} is too dark for a light band`);
});

test('a course that is already light is left as it is', () => {
  const lightCourseBrand: Brand = { ...darkCourseBrand, colors: { ...darkCourseBrand.colors, bg: '#fdfcf8' } };
  assert.equal(makeBrandLight(lightCourseBrand), lightCourseBrand);
});
