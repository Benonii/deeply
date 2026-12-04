import { useEffect } from 'react';
import type React from 'react';
import { DEEPLY_BRAND, DEEPLY_LIGHT_BRAND, giveCoursePalette, hasGreyAccents } from '../../convex/lib/brand';
import {
  ensureContrast,
  listShaderColors,
  makeBrandLight,
  makeBrandReadable,
  softenButtonAccent,
  softenBrandAccents
} from '../../convex/lib/brandContrast';
import type { Brand } from '../../convex/lib/courseSchema';
import type { UntrustedBrand } from '../types';
import type { ColorScheme } from './colorScheme';

export { DEEPLY_BRAND };

const MONO_FALLBACK = 'ui-monospace, SFMono-Regular, Menlo, monospace';

const INK_CONTRAST = 4.5;
const RAISED_SURFACE_SHARE: Record<ColorScheme, string> = { light: '96%', dark: '82%' };
const STRONG_LINE_SHARE: Record<ColorScheme, string> = { light: '88%', dark: '75%' };

function brandVariables(brand: Brand, scheme: ColorScheme): Record<string, string> {
  const colors = brand.colors;
  const variables: Record<string, string> = {
    bg: colors.bg,
    bg2: colors.surface,
    panel: colors.surface2,
    panel2: `color-mix(in oklab, ${colors.surface2} ${RAISED_SURFACE_SHARE[scheme]}, ${colors.fg})`,
    fg: colors.fg,
    fg2: colors.fg2,
    muted: colors.muted,
    line: colors.line,
    line2: `color-mix(in oklab, ${colors.line} ${STRONG_LINE_SHARE[scheme]}, ${colors.fg})`,
    accent: colors.accent,
    accent2: colors.accent2,
    accent3: colors.accent3,
    'accent-ink': ensureContrast(colors.accent, colors.bg, INK_CONTRAST),
    'accent2-ink': ensureContrast(colors.accent2, colors.bg, INK_CONTRAST),
    'accent3-ink': ensureContrast(colors.accent3, colors.bg, INK_CONTRAST),
    'on-accent': colors.onAccent,
    'color-scheme': isLight(colors.bg) ? 'light' : 'dark'
  };
  return Object.fromEntries(Object.entries(variables).map(([name, cssValue]) => [`--${scheme}-${name}`, cssValue]));
}

export function readLightBrand(brand: Brand): Brand {
  return brand === DEEPLY_BRAND ? DEEPLY_LIGHT_BRAND : softenBrandAccents(makeBrandLight(brand), brand, 'light');
}

function readDarkBrand(brand: Brand): Brand {
  return brand === DEEPLY_BRAND ? brand : softenBrandAccents(brand, brand, 'dark');
}

export function readCourseMarkColor(accent: string): string {
  return softenButtonAccent(accent, 'dark');
}

export function readSchemeBrand(brand: Brand, scheme: ColorScheme): Brand {
  return scheme === 'dark' ? readDarkBrand(brand) : readLightBrand(brand);
}

export function readThemedStyle(brand: Brand): React.CSSProperties {
  return {
    ...brandVariables(readLightBrand(brand), 'light'),
    ...brandVariables(readDarkBrand(brand), 'dark'),
    '--font-mono': `'${brand.fonts.mono}', ${MONO_FALLBACK}`
  } as React.CSSProperties;
}

const loaded = new Set<string>();
export function useBrandFonts(brand: Brand) {
  useEffect(() => {
    const family = brand.fonts.mono;
    if (!family || loaded.has(family)) return;
    loaded.add(family);
    const name = encodeURIComponent(family).replace(/%20/g, '+');
    for (const href of [
      `https://fonts.googleapis.com/css2?family=${name}:wght@400;500;600&display=swap`,
      `https://fonts.googleapis.com/css2?family=${name}&display=swap`
    ]) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      document.head.appendChild(link);
    }
  }, [brand.fonts.mono]);
}

export function shaderColors(brand: Brand) {
  return listShaderColors(brand);
}

const COLOR = /^(#[0-9a-fA-F]{3,8}|(rgb|hsl|oklch|oklab)a?\([0-9.,%\s/-]+\))$/;
const FONT = /^[A-Za-z0-9 ]{2,40}$/;
const SHADER_KINDS = ['mesh', 'grain', 'dither'] as const;
const isShaderKind = (candidate: unknown): candidate is (typeof SHADER_KINDS)[number] =>
  SHADER_KINDS.some((kind) => kind === candidate);
export function sanitizeBrand(input: unknown, fallback: Brand = DEEPLY_BRAND): Brand {
  if (!input || typeof input !== 'object') return fallback;
  const brand = input as UntrustedBrand;
  const readColor = (candidate: unknown) =>
    typeof candidate === 'string' && COLOR.test(candidate.trim()) ? candidate.trim() : undefined;
  const readFont = (candidate: unknown) =>
    typeof candidate === 'string' && FONT.test(candidate) ? candidate : undefined;
  const colors = Object.fromEntries(
    Object.entries(fallback.colors).map(([key, fallbackColor]) => [
      key,
      readColor(brand.colors?.[key]) ?? fallbackColor
    ])
  ) as Brand['colors'];
  const font = (fontKey: keyof Brand['fonts']) => readFont(brand.fonts?.[fontKey]) ?? fallback.fonts[fontKey];
  const shaderColors = Array.isArray(brand.shader?.colors)
    ? brand.shader.colors.filter((color: unknown): color is string => typeof color === 'string' && COLOR.test(color))
    : [];
  const shaderKind = brand.shader?.kind;
  const cleanBrand: Brand = {
    name: typeof brand.name === 'string' ? brand.name.slice(0, 60) : fallback.name,
    colors,
    fonts: { display: font('display'), body: font('body'), mono: font('mono') },
    shader:
      isShaderKind(shaderKind) && shaderColors.length >= 2
        ? { kind: shaderKind, colors: shaderColors.slice(0, 5) }
        : undefined,
    source: typeof brand.source === 'string' ? brand.source.slice(0, 200) : undefined
  };
  return makeBrandReadable(hasGreyAccents(cleanBrand) ? giveCoursePalette(cleanBrand) : cleanBrand);
}

export function isLight(hex: string) {
  const match = /^#([0-9a-f]{6})/i.exec(hex);
  if (!match) return false;
  const rgbValue = parseInt(match[1], 16);
  const [red, green, blue] = [(rgbValue >> 16) & 255, (rgbValue >> 8) & 255, rgbValue & 255];
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue > 150;
}
