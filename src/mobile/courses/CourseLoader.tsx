import { useNavigate } from '@farm.js/native';
import { StyleSheet, View } from 'react-native';

import { useGeneratedCourse } from '../../platform/generatedCourseHooks';
import { AppButton } from '../components/AppButton';
import { ColorsProvider } from '../components/AppScreen';
import { PageNotice } from '../components/PageNotice';
import { Skeleton, SkeletonList } from '../components/Skeleton';
import { useSessionStatus } from '../session';
import { PAGE_PADDING } from '../sizes';

import type { ReactNode } from 'react';
import type { ShellCourse } from '../../platform/model';

interface CourseLoaderProps {
  slug: string;
  children: (course: ShellCourse) => ReactNode;
}

const CourseMissing = ({ isSignedOut }: { isSignedOut: boolean }) => {
  const navigate = useNavigate();
  if (isSignedOut)
    return (
      <PageNotice title="Sign in to open this course" message="Your courses are private to your account.">
        <AppButton isPrimary label="Sign in" onPress={() => navigate('/account')} />
      </PageNotice>
    );
  return <PageNotice title="This course is not there" message="It may have been deleted." />;
};

export const CourseLoader = ({ slug, children }: CourseLoaderProps) => {
  const status = useSessionStatus();
  const course = useGeneratedCourse(slug);
  if (course) return <ColorsProvider brand={course.brand}>{children(course)}</ColorsProvider>;
  if (course === undefined || status === 'loading')
    return (
      <View style={styles.loading}>
        <Skeleton width="40%" />
        <Skeleton width="85%" height={28} />
        <SkeletonList rowCount={6} rowHeight={64} />
      </View>
    );
  return <CourseMissing isSignedOut={status === 'signedOut'} />;
};

const styles = StyleSheet.create({ loading: { gap: 16, padding: PAGE_PADDING } });
