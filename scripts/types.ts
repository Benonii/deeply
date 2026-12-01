import type { ModulePack } from '../convex/lib/courseSchema.ts';

export interface StoredCourse {
  _id: string;
  slug: string;
}

export interface StoredModule {
  courseId: string;
  n: number;
  pack?: unknown;
}

export interface ModuleToAudit {
  courseSlug: string;
  moduleNumber: number;
  pack: ModulePack;
}

export interface SampleFailure {
  courseSlug: string;
  moduleNumber: number;
  moduleID: string;
  where: string;
  message: string;
  shouldBlockPublishing: boolean;
}

export interface AuditSource {
  exportDirectory?: string;
  deploymentArguments: string[];
}
