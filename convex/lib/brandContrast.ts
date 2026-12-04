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

function readHue(hex: string): number | null {
  const channels = readChannels(hex);
  if (!channels) return null;
  const [red, green, blue] = channels.map((channel) => channel / 255);
  const highest = Math.max(red, green, blue);
  const spread = highest - Math.min(red, green, blue);
  if (spread === 0) return 0;
  const sector =
    highest === red
      ? ((green - blue) / spread + 6) % 6
      : highest === green
        ? (blue - red) / spread + 2
        : (red - green) / spread + 4;
  return sector * 60;
}

function writeHsl(hue: number, saturation: number, lightness: number): string {
  const chroma = (1 - Math.abs(2 * lightness - 1)) * saturation;
  const readChannel = (offset: number) => {
    const position = (offset + hue / 30) % 12;
    return lightness - (chroma / 2) * Math.max(-1, Math.min(position - 3, 9 - position, 1));
  };
  return writeHex([readChannel(0), readChannel(8), readChannel(4)].map((channel) => channel * 255));
}

export type SoftScheme = 'light' | 'dark';

const SOFT_ACCENT_SATURATION = 0.55;
const SOFT_ACCENT_MAX_LIGHTNESS: Record<SoftScheme, number> = { light: 0.6, dark: 0.62 };
const WHITE_TEXT_CONTRAST = 3.5;
const LIGHTNESS_STEP = 0.01;
const ORANGE_HUE_RANGE = { from: 15, to: 35 };
const ORANGE_HUE_REPLACEMENT = 325;
const YELLOW_HUE_RANGE = { from: 36, to: 65 };
const BUTTON_YELLOW = { hue: 46, saturation: 0.85, lightness: 0.62 };
const DARK_BUTTON_TEXT = '#111113';

function isHueWithin(hue: number, range: { from: number; to: number }): boolean {
  return hue >= range.from && hue <= range.to;
}

export function softenAccent(hex: string, scheme: SoftScheme): string {
  const hue = readHue(hex);
  if (hue === null) return hex;
  return writeSoftTint(hue, scheme);
}

export function softenButtonAccent(hex: string, scheme: SoftScheme): string {
  const hue = readHue(hex);
  if (hue === null) return hex;
  if (isHueWithin(hue, YELLOW_HUE_RANGE)) {
    return writeHsl(BUTTON_YELLOW.hue, BUTTON_YELLOW.saturation, BUTTON_YELLOW.lightness);
  }
  return writeSoftTint(isHueWithin(hue, ORANGE_HUE_RANGE) ? ORANGE_HUE_REPLACEMENT : hue, scheme);
}

function writeSoftTint(hue: number, scheme: SoftScheme): string {
  for (let lightness = SOFT_ACCENT_MAX_LIGHTNESS[scheme]; lightness > 0; lightness -= LIGHTNESS_STEP) {
    const candidate = writeHsl(hue, SOFT_ACCENT_SATURATION, lightness);
    if ((measureContrast(WHITE, candidate) ?? 0) >= WHITE_TEXT_CONTRAST) return candidate;
  }
  return writeHsl(hue, SOFT_ACCENT_SATURATION, 0);
}

export function softenBrandAccents(brand: Brand, accentSource: Brand, scheme: SoftScheme): Brand {
  const accent = softenButtonAccent(accentSource.colors.accent, scheme);
  return {
    ...brand,
    colors: {
      ...brand.colors,
      accent,
      accent2: softenAccent(accentSource.colors.accent2, scheme),
      accent3: softenAccent(accentSource.colors.accent3, scheme),
      onAccent: (measureContrast(WHITE, accent) ?? 0) >= WHITE_TEXT_CONTRAST ? WHITE : DARK_BUTTON_TEXT
    }
  };
}
