import { ModulePack } from './courseSchema';

import type { PackReplacement, StoredModulePack } from './types';

const readPackId = (pack: unknown): string | undefined =>
  typeof pack === 'object' && pack !== null && 'id' in pack && typeof pack.id === 'string' ? pack.id : undefined;

export function decidePackReplacement(stored: StoredModulePack | null, pack: unknown): PackReplacement {
  if (stored === null) return { status: 'unknownModule' };
  if (stored.status !== 'ready') return { status: 'moduleNotReady' };
  const parsed = ModulePack.safeParse(pack);
  if (!parsed.success)
    return {
      status: 'invalidPack',
      problems: parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    };
  const storedId = readPackId(stored.pack);
  if (storedId !== parsed.data.id)
    return { status: 'differentModule', storedId: storedId ?? '', givenId: parsed.data.id };
  return { status: 'replace' };
}
