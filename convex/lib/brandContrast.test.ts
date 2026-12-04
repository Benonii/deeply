import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildDefaultCourseBrand,
  COURSE_PALETTES,
  DEEPLY_BRAND,
  giveCoursePalette,
  hasGreyAccents,
  pickCoursePalette
} from './brand';
import {
  makeBrandLight,
  makeBrandReadable,
  measureContrast,
  measureLuminance,
  softenAccent,
  softenBrandAccents,
  softenButtonAccent
} from './brandContrast';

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

test('the dark header band carries the course colours, still dark enough for white text', () => {
  const readableBrand = makeBrandReadable(darkCourseBrand);
  const tints = readableBrand.shader?.colors.slice(1, -1) ?? [];
  assert.equal(tints.length, 3);
  for (const tint of tints) {
    assert.ok((measureLuminance(tint) ?? 0) >= 0.05, `${tint} vanishes on a dark page`);
    assert.ok((measureContrast(tint, '#ffffff') ?? 0) >= 4.5, `${tint} is too light for white text`);
  }
});

test('a course published without a brand gets a coloured palette, the same one every time', () => {
  const brand = buildDefaultCourseBrand('Web Components');
  assert.equal(hasGreyAccents(brand), false);
  assert.deepEqual(buildDefaultCourseBrand('Web Components').colors, brand.colors);
  const palettes = new Set(
    ['CRDTs', 'Prompt caching', 'OAuth', 'Split custody'].map((title) => pickCoursePalette(title).accent)
  );
  assert.ok(palettes.size > 1, 'every title got the same palette');
});

test('a course color becomes a saturated tint of its own hue', () => {
  assert.equal(softenAccent('#ff00ff', 'light'), '#cf59cf');
  assert.equal(softenAccent('#7dd3c0', 'light'), '#2c967f');
});

test('white text stays readable on every course color in both schemes', () => {
  for (const scheme of ['light', 'dark'] as const) {
    for (const palette of COURSE_PALETTES) {
      for (const color of [palette.accent, palette.accent2, palette.accent3]) {
        const tint = softenAccent(color, scheme);
        assert.ok((measureContrast('#ffffff', tint) ?? 0) >= 3.5, `white on ${tint} is readable`);
      }
    }
  }
});

test('softening a colour is stable', () => {
  const once = softenAccent('#7dd3c0', 'light');
  assert.equal(softenAccent(once, 'light'), once);
});

test('text on a course-colored button is white, except dark text on yellow', () => {
  for (const scheme of ['light', 'dark'] as const) {
    const blueBrand = giveCoursePalette(DEEPLY_BRAND, COURSE_PALETTES[1]);
    const yellowBrand = giveCoursePalette(DEEPLY_BRAND, COURSE_PALETTES[3]);
    assert.equal(softenBrandAccents(blueBrand, blueBrand, scheme).colors.onAccent, '#ffffff');
    assert.equal(softenBrandAccents(yellowBrand, yellowBrand, scheme).colors.onAccent, '#111113');
  }
});

test('a button color is never brown: orange turns pink and amber turns bright yellow', () => {
  assert.equal(softenButtonAccent('#f0a87c', 'light'), softenAccent('#ff0095', 'light'));
  assert.equal(softenButtonAccent('#f0c27a', 'light'), '#f0ca4c');
  assert.notEqual(softenAccent('#f0c27a', 'light'), softenButtonAccent('#f0c27a', 'light'));
  assert.equal(softenButtonAccent('#8fb8ff', 'light'), softenAccent('#8fb8ff', 'light'));
});
