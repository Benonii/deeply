import type { Brand } from './courseSchema';

const HEX = /^#([0-9a-f]{6})$/i;
const WHITE = '#ffffff';
const BLACK = '#000000';
const TEXT_CONTRAST = 4.5;
const BODY_CONTRAST = 7;
const SHADER_MAX_LUMINANCE = 0.12;
const SHADER_CEILING = '#4f4f4f';
const MIX_STEP = 0.05;

function readChannels(hex: string): [number, number, number] | null {
  const match = HEX.exec(hex);
  if (!match) return null;
  const packedColor = Number.parseInt(match[1], 16);
  return [(packedColor >> 16) & 255, (packedColor >> 8) & 255, packedColor & 255];
}

function writeHex(channels: number[]): string {
  return `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`;
}

function linearize(channel: number): number {
  const scaled = channel / 255;
  return scaled <= 0.04045 ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4;
}

export function isNeutralColor(hex: string): boolean {
  const channels = readChannels(hex);
  if (!channels) return false;
  return Math.max(...channels) - Math.min(...channels) <= 24;
}

export function measureLuminance(hex: string): number | null {
  const channels = readChannels(hex);
  if (!channels) return null;
  const [red, green, blue] = channels.map(linearize);
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
}

export function measureContrast(first: string, second: string): number | null {
  const firstLuminance = measureLuminance(first);
  const secondLuminance = measureLuminance(second);
  if (firstLuminance === null || secondLuminance === null) return null;
  const [lighter, darker] = [firstLuminance, secondLuminance].sort((left, right) => right - left);
  return (lighter + 0.05) / (darker + 0.05);
}

function mixColors(from: string, to: string, amount: number): string {
  const fromChannels = readChannels(from);
  const toChannels = readChannels(to);
  if (!fromChannels || !toChannels) return from;
  return writeHex(fromChannels.map((channel, index) => channel + (toChannels[index] - channel) * amount));
}

export function ensureContrast(color: string, against: string, minimum: number): string {
  const againstLuminance = measureLuminance(against);
  if (againstLuminance === null || measureLuminance(color) === null) return color;
  const target = againstLuminance > 0.18 ? BLACK : WHITE;
  for (let amount = 0; amount <= 1; amount += MIX_STEP) {
    const candidate = mixColors(color, target, amount);
    if ((measureContrast(candidate, against) ?? 0) >= minimum) return candidate;
  }
  return target;
}

function darkenForText(color: string): string {
  for (let amount = 0; amount <= 1; amount += MIX_STEP) {
    const candidate = mixColors(color, BLACK, amount);
    if ((measureLuminance(candidate) ?? 0) <= SHADER_MAX_LUMINANCE) return candidate;
  }
  return BLACK;
}

function convertToGrey(color: string): string {
  const luminance = measureLuminance(color);
  if (luminance === null) return color;
  const scaled = luminance <= 0.0031308 ? luminance * 12.92 : 1.055 * luminance ** (1 / 2.4) - 0.055;
  const channel = Math.round(scaled * 255);
  return writeHex([channel, channel, channel]);
}

export function makeBrandMonochrome(brand: Brand): Brand {
  const { accent, accent2, accent3 } = brand.colors;
  return {
    ...brand,
    colors: {
      ...brand.colors,
      accent: convertToGrey(accent),
      accent2: convertToGrey(accent2),
      accent3: convertToGrey(accent3),
      onAccent: pickTextOn(convertToGrey(accent))
    },
    shader: { kind: brand.shader?.kind ?? 'mesh', colors: listShaderColors(brand).map(convertToGrey) }
  };
}

export function listShaderColors(brand: Brand): string[] {
  const { bg, accent, accent2, accent3 } = brand.colors;
  return brand.shader?.colors ?? [bg, accent3, accent2, accent, bg];
}

function pickTextOn(color: string): string {
  return (measureContrast(BLACK, color) ?? 0) >= (measureContrast(WHITE, color) ?? 0) ? BLACK : WHITE;
}

function listDarkShaderColors(brand: Brand): string[] {
  const { bg, accent, accent2, accent3 } = brand.colors;
  return [bg, darkenForText(accent3), darkenForText(accent2), darkenForText(accent), bg];
}

export function makeBrandReadable(brand: Brand): Brand {
  const { bg } = brand.colors;
  const isDarkTheme = (measureLuminance(bg) ?? 0) <= 0.18;
  const accentBase = isDarkTheme ? SHADER_CEILING : bg;
  const accent = ensureContrast(ensureContrast(brand.colors.accent, accentBase, TEXT_CONTRAST), bg, TEXT_CONTRAST);
  const shaderColors = listShaderColors(brand);
  return {
    ...brand,
    colors: {
      ...brand.colors,
      fg: ensureContrast(brand.colors.fg, bg, BODY_CONTRAST),
      fg2: ensureContrast(brand.colors.fg2, bg, TEXT_CONTRAST),
      muted: ensureContrast(brand.colors.muted, bg, TEXT_CONTRAST),
      accent,
      accent2: ensureContrast(brand.colors.accent2, bg, TEXT_CONTRAST),
      accent3: ensureContrast(brand.colors.accent3, bg, TEXT_CONTRAST),
      onAccent: pickTextOn(accent)
    },
    shader: {
      kind: brand.shader?.kind ?? 'mesh',
      colors: isDarkTheme ? listDarkShaderColors(brand) : shaderColors
    }
  };
}

const LIGHT_SURFACES = {
  bg: WHITE,
  surface: '#fafafa',
  surface2: '#f4f4f5',
  fg: '#111113',
  fg2: '#3f3f46',
  muted: '#71717a',
  line: '#e4e4e7'
};
const PASTEL_MIN_LUMINANCE = 0.45;

function lightenToPastel(color: string): string {
  for (let amount = 0; amount <= 1; amount += MIX_STEP) {
    const candidate = mixColors(color, WHITE, amount);
    if ((measureLuminance(candidate) ?? 1) >= PASTEL_MIN_LUMINANCE) return candidate;
  }
  return WHITE;
}

export function isLightBrand(brand: Brand): boolean {
  return (measureLuminance(brand.colors.bg) ?? 0) > 0.18;
}

export function makeBrandLight(brand: Brand): Brand {
  if (isLightBrand(brand)) return brand;
  const { accent, accent2, accent3 } = brand.colors;
  const readableAccent = ensureContrast(accent, WHITE, TEXT_CONTRAST);
  return {
    ...brand,
    colors: {
      ...LIGHT_SURFACES,
      accent: readableAccent,
      accent2: ensureContrast(accent2, WHITE, TEXT_CONTRAST),
      accent3: ensureContrast(accent3, WHITE, TEXT_CONTRAST),
      onAccent: pickTextOn(readableAccent)
    },
    shader: {
      kind: brand.shader?.kind ?? 'mesh',
      colors: [WHITE, lightenToPastel(accent3), lightenToPastel(accent2), lightenToPastel(accent), WHITE]
    }
  };
}

type OklchColor = { lightness: number; chroma: number; hue: number };

function convertToOklch(hex: string): OklchColor | null {
  const channels = readChannels(hex);
  if (!channels) return null;
  const [red, green, blue] = channels.map(linearize);
  const longCone = Math.cbrt(0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue);
  const mediumCone = Math.cbrt(0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue);
  const shortCone = Math.cbrt(0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue);
  const lightness = 0.2104542553 * longCone + 0.793617785 * mediumCone - 0.0040720468 * shortCone;
  const greenRed = 1.9779984951 * longCone - 2.428592205 * mediumCone + 0.4505937099 * shortCone;
  const blueYellow = 0.0259040371 * longCone + 0.7827717662 * mediumCone - 0.808675766 * shortCone;
  return { lightness, chroma: Math.hypot(greenRed, blueYellow), hue: Math.atan2(blueYellow, greenRed) };
}

function delinearize(channel: number): number {
  const scaled = channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055;
  return Math.min(255, Math.max(0, scaled * 255));
}

function convertFromOklch({ lightness, chroma, hue }: OklchColor): string {
  const greenRed = chroma * Math.cos(hue);
  const blueYellow = chroma * Math.sin(hue);
  const longCone = (lightness + 0.3963377774 * greenRed + 0.2158037573 * blueYellow) ** 3;
  const mediumCone = (lightness - 0.1055613458 * greenRed - 0.0638541728 * blueYellow) ** 3;
  const shortCone = (lightness - 0.0894841775 * greenRed - 1.291485548 * blueYellow) ** 3;
  return writeHex(
    [
      4.0767416621 * longCone - 3.3077115913 * mediumCone + 0.2309699292 * shortCone,
      -1.2684380046 * longCone + 2.6097574011 * mediumCone - 0.3413193965 * shortCone,
      -0.0041960863 * longCone - 0.7034186147 * mediumCone + 1.707614701 * shortCone
    ].map(delinearize)
  );
}

export type SoftScheme = 'light' | 'dark';

const SOFT_ACCENT_LIGHTNESS: Record<SoftScheme, number> = { light: 0.8, dark: 0.85 };
const SOFT_ACCENT_MAX_CHROMA = 0.07;

export function softenAccent(hex: string, scheme: SoftScheme): string {
  const color = convertToOklch(hex);
  if (!color) return hex;
  return convertFromOklch({
    lightness: SOFT_ACCENT_LIGHTNESS[scheme],
    chroma: Math.min(color.chroma, SOFT_ACCENT_MAX_CHROMA),
    hue: color.hue
  });
}

export function softenBrandAccents(brand: Brand, accentSource: Brand, scheme: SoftScheme): Brand {
  const accent = softenAccent(accentSource.colors.accent, scheme);
  return {
    ...brand,
    colors: {
      ...brand.colors,
      accent,
      accent2: softenAccent(accentSource.colors.accent2, scheme),
      accent3: softenAccent(accentSource.colors.accent3, scheme),
      onAccent: pickTextOn(accent)
    }
  };
}
