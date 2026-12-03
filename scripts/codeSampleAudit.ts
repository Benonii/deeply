import { compareCodeRuns } from '../convex/checks/codeRuns/check.ts';
import { listCodeSamples, toCodeRunReports } from '../convex/checks/codeRuns/reports.ts';
import { listRunnableCodeBlocks } from '../convex/checks/moduleText.ts';
import { runCodeSamples } from '../convex/lib/codeSampleRunner.ts';

import type { ModuleToAudit, SampleFailure } from './types.ts';

export const auditModule = async ({ courseSlug, moduleNumber, pack }: ModuleToAudit): Promise<SampleFailure[]> => {
  const blocks = listRunnableCodeBlocks(pack);
  if (blocks.length === 0) return [];
  const reports = toCodeRunReports(blocks, await runCodeSamples(listCodeSamples(blocks)));
  const raisingPlaces = new Set(
    blocks.filter((_, index) => reports[index].error !== undefined).map((block) => block.where)
  );
  return compareCodeRuns(pack, reports).problems.map((problem) => ({
    courseSlug,
    moduleNumber,
    moduleID: pack.id,
    where: problem.where,
    message: problem.message,
    shouldBlockPublishing: raisingPlaces.has(problem.where)
  }));
};
