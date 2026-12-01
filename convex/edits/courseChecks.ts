import { quizTransferCheck } from '../checks/quizTransfer/check';
import { runChecks } from '../checks/runner';
import { termOrderCheck } from '../checks/termOrder/check';
import { listNewFixNotes, prefixNotes } from './checkProblems';

import type { CheckRegistration } from '../checks/types';
import type { ConceptMap } from '../lib/conceptMapSchema';
import type { GlossaryTerm, ModulePack } from '../lib/courseSchema';

const TERM_CHECKS: CheckRegistration[] = [
  { check: termOrderCheck, mode: 'on' },
  { check: quizTransferCheck, mode: 'on' }
];

export function listTermsTaughtIn(modules: ModulePack[]): GlossaryTerm[] {
  return modules.flatMap((pack) =>
    (pack.glossary ?? []).map((term) => ({ ...term, taughtIn: term.taughtIn ?? pack.id }))
  );
}

function readGlossaryIds(pack: ModulePack): string {
  return (pack.glossary ?? []).map((term) => term.id).join(',');
}

async function runTermChecks(pack: ModulePack, map: ConceptMap, termsTaughtEarlier: GlossaryTerm[]) {
  const run = await runChecks({ pack, map, termsTaughtEarlier }, { registry: TERM_CHECKS });
  return { checkResults: run.results, lintProblems: [] };
}

export async function listLaterModuleNotes(
  modules: ModulePack[],
  editedPack: ModulePack,
  map: ConceptMap
): Promise<string[]> {
  const index = modules.findIndex((pack) => pack.id === editedPack.id);
  if (index < 0 || readGlossaryIds(modules[index]) === readGlossaryIds(editedPack)) return [];
  const editedModules = modules.map((pack) => (pack.id === editedPack.id ? editedPack : pack));
  const notes: string[] = [];
  for (let laterIndex = index + 1; laterIndex < modules.length; laterIndex += 1) {
    const pack = modules[laterIndex];
    const before = await runTermChecks(pack, map, listTermsTaughtIn(modules.slice(0, laterIndex)));
    const after = await runTermChecks(pack, map, listTermsTaughtIn(editedModules.slice(0, laterIndex)));
    notes.push(...prefixNotes(`module ${pack.id}`, listNewFixNotes(after, before)));
  }
  return notes;
}
