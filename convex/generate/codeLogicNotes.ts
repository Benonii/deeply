import { traceInBrowserRuntime } from '../checks/actions';
import { checkCodeLogic, codeLogicCheck, listCodeLogicFixNotes } from '../checks/codeLogic/check';
import { CHECK_REGISTRY } from '../checks/registry';

import type { ActionCtx } from '../_generated/server';
import type { ModulePack } from '../lib/courseSchema';

const isCodeLogicBlocking = () =>
  CHECK_REGISTRY.some(({ check, mode }) => check.checkId === codeLogicCheck.checkId && mode === 'on');

export async function checkModuleCodeLogic(context: ActionCtx, pack: ModulePack): Promise<string[]> {
  if (!isCodeLogicBlocking()) return [];
  return listCodeLogicFixNotes(checkCodeLogic(pack, await traceInBrowserRuntime(context, pack)));
}
