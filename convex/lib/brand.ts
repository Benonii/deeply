import { isNeutralColor, makeBrandReadable } from './brandContrast';

import { Brand } from './courseSchema';

export const DEEPLY_BRAND: Brand = {
  name: 'Deeply',
  colors: {
    bg: '#000000',
    surface: '#0a0a0a',
    surface2: '#141414',
    fg: '#f5f5f5',
    fg2: '#d0d0d0',
    muted: '#8c8c8c',
    line: '#262626',
    accent: '#c9f0ff',
    accent2: '#ff8f70',
    accent3: '#a99bff',
    onAccent: '#001018'
  },
  fonts: { display: 'Unbounded', body: 'Geist', mono: 'JetBrains Mono' },
  shader: { kind: 'dither', colors: ['#000000', '#3a3a3a'] },
  source: 'designed'
};

export const DEEPLY_LIGHT_BRAND: Brand = {
  ...DEEPLY_BRAND,
  colors: {
    bg: '#ffffff',
    surface: '#fafafa',
    surface2: '#f4f4f5',
    fg: '#111113',
    fg2: '#3f3f46',
    muted: '#71717a',
    line: '#e4e4e7',
    accent: '#2f6fed',
    accent2: '#e0533d',
    accent3: '#6d5bd0',
    onAccent: '#ffffff'
  },
  shader: { kind: 'dither', colors: ['#ffffff', '#d4d4d8'] }
};

const BRAND_NAME_MAX_LENGTH = 60;

type CoursePalette = Pick<Brand['colors'], 'accent' | 'accent2' | 'accent3'>;

export const COURSE_PALETTES: CoursePalette[] = [
  { accent: '#7dd3c0', accent2: '#e9b872', accent3: '#9fb4ff' },
  { accent: '#8fb8ff', accent2: '#f0a87c', accent3: '#b9a6ff' },
  { accent: '#b8a6ff', accent2: '#7fd1c7', accent3: '#f2b880' },
  { accent: '#f0c27a', accent2: '#8ccfe0', accent3: '#d9a0c8' },
  { accent: '#f0a3b5', accent2: '#9fc9a8', accent3: '#a9b8f5' },
  { accent: '#9fd49a', accent2: '#e8b06e', accent3: '#8fb3e8' }
];

export const COURSE_PALETTE_NAMES = ['Teal', 'Blue', 'Violet', 'Yellow', 'Rose', 'Green'];

export function pickCoursePalette(name: string): CoursePalette {
  let hash = 0;
  for (const character of name.trim().toLowerCase()) hash = (hash * 31 + (character.codePointAt(0) ?? 0)) >>> 0;
  return COURSE_PALETTES[hash % COURSE_PALETTES.length];
}

export function hasGreyAccents(brand: Brand): boolean {
  const { accent, accent2, accent3 } = brand.colors;
  return [accent, accent2, accent3].every(isNeutralColor);
}

export function giveCoursePalette(brand: Brand, palette: CoursePalette = pickCoursePalette(brand.name)): Brand {
  return { ...brand, colors: { ...brand.colors, ...palette }, shader: undefined };
}

export function readCoursePaletteIndex(readableBrand: Brand): number {
  return COURSE_PALETTES.findIndex(
    (palette) =>
      makeBrandReadable(giveCoursePalette(readableBrand, palette)).colors.accent === readableBrand.colors.accent
  );
}

export function paintCourseBrand(storedBrand: unknown, title: string, paletteIndex: number): Brand | null {
  const palette = COURSE_PALETTES[paletteIndex];
  if (!palette) return null;
  const parsedBrand = Brand.safeParse(storedBrand);
  return giveCoursePalette(parsedBrand.success ? parsedBrand.data : buildDefaultCourseBrand(title), palette);
}

export function buildDefaultCourseBrand(name: string): Brand {
  const trimmedName = name.trim().slice(0, BRAND_NAME_MAX_LENGTH);
  return makeBrandReadable(
    giveCoursePalette({ ...DEEPLY_BRAND, name: trimmedName.length > 0 ? trimmedName : DEEPLY_BRAND.name })
  );
}
