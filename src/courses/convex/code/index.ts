import { registerRefs } from '../../../engine/codeRegistry';
import type { CodeReference } from '../../../engine/codeTypes';
import { backendRefs } from './backend';
import { clientRefs } from './client';
import lines from './lines.json';

export const allRefs: Record<string, CodeReference> = { ...clientRefs, ...backendRefs };
registerRefs(allRefs, lines as Record<string, (number | null)[]>);
