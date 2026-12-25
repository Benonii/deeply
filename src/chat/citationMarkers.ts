const CITATION_MARKER_PATTERN = /\s?\u{E200}[^\u{E201}]*(?:\u{E201}|$)/gu;

const STRAY_MARKER_PATTERN = /[\u{E200}-\u{E2FF}]/gu;

export function stripCitationMarkers(text: string): string {
  return text.replace(CITATION_MARKER_PATTERN, '').replace(STRAY_MARKER_PATTERN, '');
}
