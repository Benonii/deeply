import { ensureContrast } from '../../convex/lib/brandContrast';
import { DEEPLY_BRAND, readSchemeBrand } from '../engine/theme';

import type { Brand } from '../../convex/lib/courseSchema';
import type { ColorScheme } from '../engine/colorScheme';
import type { Colors } from './types';

const HEX_COLOR = /^#[0-9a-f]{6}$/i;

const TEXT_CONTRAST = 4.5;

const HIGHEST_CHANNEL = 255;

const FIXED_COLORS = {
  light: {
    right: '#2f8a3e',
    wrong: '#c4655a',
    scrim: '#00000047',
    keyword: '#c8372d',
    quoted: '#9a6700',
    comment: '#6e6e76',
    number: '#a3359a',
    functionName: '#1f6fb2',
    typeName: '#0f7a68'
  },
  dark: {
    right: '#7fc98a',
    wrong: '#e39a90',
    scrim: '#000000aa',
    keyword: '#ff7a6e',
    quoted: '#f3c55a',
    comment: '#7a7a7a',
    number: '#d68ad0',
    functionName: '#9fd3ff',
    typeName: '#6fd8c0'
  }
};

const STRONG_LINES: Record<ColorScheme, string> = { light: '#d4d4d8', dark: '#363636' };

export function fadeColor(hexColor: string, opacity: number): string {
  const channel = Math.round(opacity * HIGHEST_CHANNEL);
  return `${hexColor.slice(0, 7)}${channel.toString(16).padStart(2, '0')}`;
}

function readPlainColors(brand: Brand, scheme: ColorScheme): Brand['colors'] {
  const fallback = readSchemeBrand(DEEPLY_BRAND, scheme).colors;
  const { colors } = readSchemeBrand(brand, scheme);
  return Object.fromEntries(
    Object.entries(fallback).map(([name, fallbackColor]) => {
      const brandColor = colors[name as keyof Brand['colors']];
      return [name, HEX_COLOR.test(brandColor) ? brandColor : fallbackColor];
    })
  ) as Brand['colors'];
}

export function readColors(brand: Brand, scheme: ColorScheme): Colors {
  const colors = readPlainColors(brand, scheme);
  const readInk = (color: string) => ensureContrast(color, colors.bg, TEXT_CONTRAST);
  return {
    ...FIXED_COLORS[scheme],
    ground: colors.bg,
    raised: colors.surface,
    panel: colors.surface2,
    ink: colors.fg,
    inkSoft: colors.fg2,
    muted: colors.muted,
    line: colors.line,
    strongLine: STRONG_LINES[scheme],
    accent: colors.accent,
    accentInk: readInk(colors.accent),
    onAccent: colors.onAccent,
    second: colors.accent2,
    secondInk: readInk(colors.accent2),
    third: colors.accent3,
    thirdInk: readInk(colors.accent3)
  };
}
