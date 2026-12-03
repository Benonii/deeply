import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { usePathname } from '@farm.js/core/navigation';
import { DEEPLY_BRAND } from '../engine/theme';
import { ExpandedFrame } from '../expanded/ExpandedFrame';
import { useConvexClient } from './convexClient';
import { CourseRoutes } from './CourseRoutes';
import { CourseSkeleton } from './CourseSkeleton';
import { ErrorBoundary } from './ErrorBoundary';
import { fromGenerated, type GeneratedCourseDocument } from './model';
import { NotFound } from './NotFound';

import type { CourseSection } from '../types';

function CourseMessage({ title, lede }: { title: string; lede: string }) {
  return (
    <ExpandedFrame title="Course">
      <div className="page-head">
        <h1>{title}</h1>
        <p className="lede">{lede}</p>
      </div>
    </ExpandedFrame>
  );
}

function GeneratedCourse({ slug, section }: { slug: string; section?: CourseSection }) {
  const generatedCourse = useQuery(anyApi.courses.getBySlug, { slug }) as GeneratedCourseDocument | null | undefined;
  if (generatedCourse === undefined) return <CourseSkeleton section={section} />;
  if (generatedCourse === null)
    return (
      <ExpandedFrame title="Course">
        <NotFound what="course" back="/" />
      </ExpandedFrame>
    );
  const course = fromGenerated(generatedCourse, DEEPLY_BRAND);
  if (
    generatedCourse.course.status === 'failed' &&
    !course.modules.some((courseModule) => courseModule.status === 'ready')
  ) {
    return (
      <ExpandedFrame title={course.title}>
        <div className="page-head">
          <div className="eyebrow">Generation failed</div>
          <h1>{course.title}</h1>
          <p className="lede">{generatedCourse.course.error ?? 'Something went wrong while writing this course.'}</p>
        </div>
      </ExpandedFrame>
    );
  }
  return (
    <CourseRoutes
      course={course}
      section={section}
      opening={{ kind: 'generated', courseId: slug, title: course.title }}
    />
  );
}

export function GeneratedCourseScreen({ slug, section }: { slug: string; section?: CourseSection }) {
  const client = useConvexClient();
  const route = usePathname();
  if (!client)
    return (
      <CourseMessage
        title="Community courses need the Deeply backend."
        lede="This copy of the app isn't connected to one."
      />
    );
  return (
    <ErrorBoundary
      resetKey={route}
      fallback={
        <CourseMessage
          title="Couldn't load this course."
          lede="The course service isn't available right now. Try again in a minute."
        />
      }
    >
      <GeneratedCourse slug={slug} section={section} />
    </ErrorBoundary>
  );
}
