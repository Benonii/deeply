import { listRunnableCodeBlocks } from '../convex/checks/moduleText.ts';
import { auditModule } from './codeSampleAudit.ts';
import { isModulePack, readSource, readTable } from './courseTables.ts';

import type { ModulePack } from '../convex/lib/courseSchema.ts';
import type { AuditSource, ModuleToAudit, SampleFailure } from './types.ts';
import type { StoredCourse, StoredModule } from './types.ts';

const listModulesToAudit = (source: AuditSource): ModuleToAudit[] => {
  const courseSlugs = new Map(readTable<StoredCourse>('courses', source).map((course) => [course._id, course.slug]));
  return readTable<StoredModule>('courseModules', source)
    .filter((stored): stored is StoredModule & { pack: ModulePack } => isModulePack(stored.pack))
    .map((stored) => ({
      courseSlug: courseSlugs.get(stored.courseId) ?? stored.courseId,
      moduleNumber: stored.n,
      pack: stored.pack
    }))
    .sort((left, right) => left.courseSlug.localeCompare(right.courseSlug) || left.moduleNumber - right.moduleNumber);
};

const describeFailure = (failure: SampleFailure): string =>
  `${failure.shouldBlockPublishing ? 'RAISES' : 'OUTPUT'}  ${failure.courseSlug} module ${failure.moduleNumber} (${failure.moduleID}) ${failure.where}: ${failure.message}`;

const auditCodeSamples = async (source: AuditSource): Promise<number> => {
  const modules = listModulesToAudit(source);
  const failures: SampleFailure[] = [];
  let blockCount = 0;
  for (const moduleToAudit of modules) {
    blockCount += listRunnableCodeBlocks(moduleToAudit.pack).length;
    const moduleFailures = await auditModule(moduleToAudit);
    for (const failure of moduleFailures) console.log(describeFailure(failure));
    failures.push(...moduleFailures);
  }
  const raising = failures.filter((failure) => failure.shouldBlockPublishing).length;
  console.log(
    `${modules.length} modules, ${blockCount} runnable code blocks, ${raising} raise in the browser runtime, ${failures.length - raising} print something other than their expectedOutput`
  );
  return failures.length === 0 ? 0 : 1;
};

process.exitCode = await auditCodeSamples(readSource(process.argv.slice(2)));
