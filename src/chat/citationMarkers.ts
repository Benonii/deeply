const CITATION_MARKER_PATTERN = /\s?\u{E200}[^\u{E201}]*(?:\u{E201}|$)/gu;

const INLINE_SOURCE_LINK_PATTERN = /\s?\(\[[^\]]*\]\(https?:\/\/[^)\s]*\)\)/g;

const STRAY_MARKER_PATTERN = /[\u{E200}-\u{E2FF}]/gu;

export function stripCitationMarkers(text: string): string {
  return text
    .replace(CITATION_MARKER_PATTERN, '')
    .replace(INLINE_SOURCE_LINK_PATTERN, '')
    .replace(STRAY_MARKER_PATTERN, '');
}
