import { useMemo } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { DEEPLY_BRAND } from '../engine/theme';
import { fromGenerated, listGeneratedModuleLinks } from './model';

import type { ParentCourseLinks } from '../types';
import type { GeneratedCourseDocument, ShellCourse } from './model';

function useCourseDocument(slug: string | null | undefined): GeneratedCourseDocument | null | undefined {
  return useQuery(anyApi.courses.getBySlug, slug ? { slug } : 'skip');
}

export function useGeneratedCourse(slug: string | null | undefined): ShellCourse | null | undefined {
  const generated = useCourseDocument(slug);
  return useMemo(() => (generated ? fromGenerated(generated, DEEPLY_BRAND) : generated), [generated]);
}

export function useParentCourseLinks(parentCourseId: string | null | undefined): ParentCourseLinks | null {
  const generated = useCourseDocument(parentCourseId);
  return useMemo(() => {
    if (!generated) return null;
    return { base: `/g/${generated.course.slug}`, modules: listGeneratedModuleLinks(generated) };
  }, [generated]);
}
