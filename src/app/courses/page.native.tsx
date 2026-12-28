import '@/mobile/installBrowserGlobals';

import { AppScreen } from '@/mobile/components/AppScreen';
import { CoursesScreen } from '@/mobile/courses/CoursesScreen';

export const metadata = { title: 'Courses' };

const CoursesPage = () => (
  <AppScreen>
    <CoursesScreen />
  </AppScreen>
);

export default CoursesPage;
