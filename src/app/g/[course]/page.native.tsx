import '@/mobile/installBrowserGlobals';

import { useRouteParams } from '@farm.js/native';

import { AppScreen } from '@/mobile/components/AppScreen';
import { CourseLoader } from '@/mobile/courses/CourseLoader';
import { CourseOverview } from '@/mobile/courses/CourseOverview';

export const metadata = { title: 'Course' };

const CoursePage = () => {
  const slug = String(useRouteParams().course);
  return (
    <AppScreen>
      <CourseLoader slug={slug}>{(course) => <CourseOverview course={course} slug={slug} />}</CourseLoader>
    </AppScreen>
  );
};

export default CoursePage;
