export const PDF_PAGE_LIMIT = 60;

export const PDF_SLICE_PAGE_LIMIT = 5;

export const PDF_SLICE_MAX_BYTES = 12 * 1024 * 1024;

export const PDF_TOTAL_MAX_BYTES = 40 * 1024 * 1024;

export const PDF_TEXT_MAX_BYTES = 2 * 1024 * 1024;

export const PDF_MEDIA_TYPE = 'application/pdf';

export const PDF_TEXT_MEDIA_TYPE = 'application/json';

const MINIMUM_READABLE_CHARACTERS = 50;

const MAXIMUM_BROKEN_SHARE = 0.1;

const BROKEN_CHARACTERS = /[\p{Co}\p{Cn}\p{Cc}\uFFFD]/gu;

export function hasReadableText(text: string): boolean {
  const characters = text.replace(/\s+/g, '');
  const readableCharacters = characters.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  const brokenCharacters = characters.match(BROKEN_CHARACTERS)?.length ?? 0;
  if (readableCharacters < MINIMUM_READABLE_CHARACTERS) return false;
  return brokenCharacters / characters.length < MAXIMUM_BROKEN_SHARE;
}
