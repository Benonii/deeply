import type { CodeReference } from './codeTypes';

export const allRefs: Record<string, CodeReference> = {};
export const lineMap: Record<string, (number | null)[]> = {};

export function registerRefs(refs: Record<string, CodeReference>, lines: Record<string, (number | null)[]> = {}) {
  Object.assign(allRefs, refs);
  Object.assign(lineMap, lines);
}
