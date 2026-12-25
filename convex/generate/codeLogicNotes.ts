import { traceInBrowserRuntime } from '../checks/actions';
import { checkCodeLogic, codeLogicCheck, listCodeLogicFixNotes } from '../checks/codeLogic/check';
import { isBlocking } from '../checks/registry';

import type { ActionCtx } from '../_generated/server';
import type { ModulePack } from '../lib/courseSchema';

export async function checkModuleCodeLogic(context: ActionCtx, pack: ModulePack): Promise<string[]> {
  if (!isBlocking(codeLogicCheck.checkId)) return [];
  return listCodeLogicFixNotes(checkCodeLogic(pack, await traceInBrowserRuntime(context, pack)));
}
