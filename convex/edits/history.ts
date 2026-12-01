import type { UndoDecision, UndoDecisionInput } from './types';

export const PREVIOUS_PACK_LIMIT = 5;

const HASH_SEEDS: [number, number] = [0xdeadbeef, 0x41c6ce57];

function writeCanonicalJson(jsonValue: unknown): string {
  if (Array.isArray(jsonValue)) return `[${jsonValue.map(writeCanonicalJson).join(',')}]`;
  if (jsonValue === null || typeof jsonValue !== 'object') return JSON.stringify(jsonValue) ?? 'null';
  const entries = Object.entries(jsonValue)
    .filter(([, entry]) => entry !== undefined)
    .sort(([left], [right]) => (left < right ? -1 : 1));
  return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${writeCanonicalJson(entry)}`).join(',')}}`;
}

export function hashPack(pack: unknown): string {
  const text = writeCanonicalJson(pack);
  let [first, second] = HASH_SEEDS;
  for (let index = 0; index < text.length; index += 1) {
    const code = text.charCodeAt(index);
    first = Math.imul(first ^ code, 2654435761);
    second = Math.imul(second ^ code, 1597334677);
  }
  first = Math.imul(first ^ (first >>> 16), 2246822507) ^ Math.imul(second ^ (second >>> 13), 3266489909);
  second = Math.imul(second ^ (second >>> 16), 2246822507) ^ Math.imul(first ^ (first >>> 13), 3266489909);
  return `${(second >>> 0).toString(36)}${(first >>> 0).toString(36)}-${text.length}`;
}

export function pushPreviousPack(previousPacks: unknown[], pack: unknown): unknown[] {
  return [pack, ...previousPacks].slice(0, PREVIOUS_PACK_LIMIT);
}

export function decideUndo(input: UndoDecisionInput): UndoDecision {
  if (input.status === 'undone') return { kind: 'done' };
  if (input.hasNewerSavedEdit)
    return { kind: 'blocked', note: 'A newer edit changed this module. Undo that one first.' };
  if (input.currentPackHash !== input.packHash)
    return { kind: 'blocked', note: 'This module changed since this edit, so it can no longer be undone here.' };
  if (input.previousPackCount === 0)
    return { kind: 'blocked', note: 'This edit is too old to undo. Only the last five versions are kept.' };
  return { kind: 'ready' };
}
