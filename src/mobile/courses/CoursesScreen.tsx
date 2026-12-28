import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import {
  COURSE_FILTERS,
  filterCourseEntries,
  listCourseEntries,
  searchCourseEntries,
  sortCourseEntries
} from '../../courses/courseList';
import { AppButton } from '../components/AppButton';
import { AppField } from '../components/AppField';
import { PageNotice } from '../components/PageNotice';
import { SegmentPicker } from '../components/SegmentPicker';
import { SignedOutNotice } from '../components/SignedOutNotice';
import { SkeletonList } from '../components/Skeleton';
import { TabTitle } from '../components/TabTitle';
import { useChatRows } from '../courseHooks';
import { useSessionStatus } from '../session';
import { PAGE_PADDING } from '../sizes';
import { CourseRow } from './CourseRow';

import type { CourseFilter, ShownCourseEntry } from '../../types';

const listEntryRows = (entry: ShownCourseEntry) => [
  { row: entry.row, subCourseCount: entry.subCourses.length, isSubCourse: false },
  ...entry.visibleSubCourses.map((row) => ({ row, subCourseCount: 0, isSubCourse: true }))
];

const NoCourses = () => {
  const navigate = useNavigate();
  return (
    <PageNotice title="No courses yet" message="Ask for a course in any chat and it lands here.">
      <AppButton isPrimary label="Ask for one" onPress={() => navigate('/')} />
    </PageNotice>
  );
};

export const CoursesScreen = () => {
  const status = useSessionStatus();
  const { rows } = useChatRows();
  const [searchText, setSearchText] = useState('');
  const [filter, setFilter] = useState<CourseFilter>('all');
  const entries = useMemo(() => sortCourseEntries(listCourseEntries(rows ?? []), 'opened'), [rows]);
  const shownRows = useMemo(
    () => filterCourseEntries(searchCourseEntries(entries, searchText), filter).flatMap(listEntryRows),
    [entries, searchText, filter]
  );
  if (status === 'signedOut')
    return <SignedOutNotice title="Your courses live here" message="Sign in to read them on this phone." />;
  if (status === 'loading' || rows === undefined)
    return (
      <>
        <TabTitle title="Courses" />
        <View style={styles.tools}>
          <SkeletonList rowCount={6} rowHeight={56} />
        </View>
      </>
    );
  if (entries.length === 0)
    return (
      <>
        <TabTitle title="Courses" />
        <NoCourses />
      </>
    );
  return (
    <FlatList
      data={shownRows}
      keyExtractor={({ row }) => String(row.id)}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      ListHeaderComponent={
        <>
          <TabTitle title="Courses" />
          <View style={styles.tools}>
            <AppField
              label="Search your courses"
              placeholder="Search your courses"
              value={searchText}
              onChangeText={setSearchText}
            />
            <SegmentPicker options={COURSE_FILTERS} chosen={filter} onChoose={setFilter} />
          </View>
        </>
      }
      ListEmptyComponent={<PageNotice title="No matches" message="No course fits this search." />}
      renderItem={({ item: shownRow }) => <CourseRow {...shownRow} />}
    />
  );
};

const styles = StyleSheet.create({ tools: { gap: 12, paddingHorizontal: PAGE_PADDING, paddingVertical: 12 } });
