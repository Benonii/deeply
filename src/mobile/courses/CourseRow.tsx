import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { readCoursePercent, readCourseSubtitle } from '../../courses/courseList';
import { readChatPath } from '../../lib/routes';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { CourseMark } from '../components/CourseMark';
import { ListRow } from '../components/ListRow';
import { ProgressBar } from '../components/ProgressBar';

import type { ChatListRow } from '../../../convex/lib/types';

interface CourseRowProps {
  row: ChatListRow;
  subCourseCount: number;
  isSubCourse: boolean;
}

export const CourseRow = ({ row, subCourseCount, isSubCourse }: CourseRowProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const percent = readCoursePercent(row);
  const isReadable = percent !== null && row.course?.kind === 'generated' && Boolean(row.courseId);
  const path = isReadable ? `/g/${row.courseId}` : readChatPath(String(row.id));
  return (
    <ListRow
      title={row.title}
      detail={readCourseSubtitle(row, subCourseCount)}
      mark={<CourseMark row={row} isSubCourse={isSubCourse} />}
      isIndented={isSubCourse}
      onPress={() => navigate(path)}
    >
      {percent !== null && (
        <View style={styles.progress}>
          <AppText size="small" color={colors.muted} style={styles.percent}>
            {percent}%
          </AppText>
          <ProgressBar share={percent / 100} />
        </View>
      )}
    </ListRow>
  );
};

const styles = StyleSheet.create({ progress: { width: 52, gap: 4 }, percent: { textAlign: 'right' } });
