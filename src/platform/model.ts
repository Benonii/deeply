import { registerRefs } from '../engine/codeRegistry';
import type { CodeReference } from '../engine/codeTypes';
import type React from 'react';
import type { Brand, Challenge, ModulePack } from '../../convex/lib/courseSchema';
import type { CoursePage } from '../engine/course';
import { sanitizeBrand } from '../engine/theme';
import { readGeneratedLearnerCourseId } from '../../convex/lib/courseCards';
import type { GeneratedCourseMeta, GeneratedModuleDetails, ParentModuleOutline } from '../types';

export type ShellModule = {
  id: string;
  n: number;
  title: string;
  kicker: string;
  minutes: number;
  summary: string;
  status: 'ready' | 'pending' | 'writing' | 'failed';
  isUnverified?: boolean;
  Component?: React.FC;
  pack?: ModulePack;
};

export type ShellCourse = {
  base: string;
  id: string;
  title: string;
  subject: string;
  tagline: string;
  summary: string;
  kind: 'concept' | 'repo';
  brand: Brand;
  modules: ShellModule[];
  pages: CoursePage[];
  challenges?: Challenge[];
  generating?: boolean;
  parentCourseId?: string | null;
  isBrief?: boolean;
};

export function listGeneratedModuleLinks(generatedCourse: GeneratedCourseDocument): ParentModuleOutline[] {
  return generatedCourse.modules.map((courseModule) => {
    const details: GeneratedModuleDetails = courseModule.pack ?? courseModule.outline ?? {};
    return {
      id: details.id ?? `m${courseModule.n}`,
      moduleNumber: courseModule.n,
      title: details.title ?? `Module ${courseModule.n}`
    };
  });
}

function registerPackRefs(refs: Record<string, unknown> | undefined) {
  if (refs) registerRefs(refs as Record<string, CodeReference>);
}

function readCourseSubject(title: string): string {
  return title.replace(/,\s*Deeply$/, '');
}

export type GeneratedCourseDocument = {
  course: {
    slug: string;
    status: string;
    topic: string;
    kind: 'concept' | 'repo';
    repo?: { owner: string; name: string } | null;
    meta?: GeneratedCourseMeta;
    error?: string;
    parentCourseId?: string | null;
    size?: 'brief' | null;
  };
  modules: {
    n: number;
    status: ShellModule['status'];
    outline?: GeneratedModuleDetails;
    pack?: ModulePack;
    error?: string;
    unverified?: boolean;
  }[];
};

export function fromGenerated(generatedCourse: GeneratedCourseDocument, fallbackBrand: Brand): ShellCourse {
  registerPackRefs(generatedCourse.course.meta?.codeRefs);
  const meta: GeneratedCourseMeta = generatedCourse.course.meta ?? {};
  return {
    base: `/g/${generatedCourse.course.slug}`,
    id: readGeneratedLearnerCourseId(generatedCourse.course.slug),
    title: meta.title ?? generatedCourse.course.topic,
    subject: generatedCourse.course.repo?.name ?? readCourseSubject(meta.title ?? generatedCourse.course.topic),
    tagline: meta.tagline ?? '',
    summary: meta.summary ?? '',
    kind: generatedCourse.course.kind,
    brand: sanitizeBrand(meta.brand, fallbackBrand),
    challenges: meta.challenges,
    pages: [],
    generating: generatedCourse.course.status !== 'ready' && generatedCourse.course.status !== 'failed',
    parentCourseId: generatedCourse.course.parentCourseId ?? null,
    isBrief: generatedCourse.course.size === 'brief',
    modules: [...generatedCourse.modules]
      .sort((first, second) => first.n - second.n)
      .map((courseModule) => {
        const details: GeneratedModuleDetails = courseModule.pack ?? courseModule.outline ?? {};
        return {
          id: details.id ?? `m${courseModule.n}`,
          n: courseModule.n,
          title: details.title ?? `Module ${courseModule.n}`,
          kicker: details.kicker ?? '',
          minutes: details.minutes ?? 20,
          summary: details.summary ?? '',
          status: courseModule.status,
          isUnverified: courseModule.unverified === true,
          pack: courseModule.status === 'ready' ? courseModule.pack : undefined
        };
      })
  };
}
