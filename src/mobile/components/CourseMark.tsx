import { CornerDownRight, MessageSquare } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { readCourseIcon } from '../../chat/courseIcons';
import { readChatInitials } from '../../chat/chatRows';
import { readCourseMarkColor } from '../../engine/theme';
import { useColors } from '../colors';
import { fadeColor } from '../palette';
import { ICON_SIZE, ICON_STROKE } from '../sizes';
import { AppText } from './AppText';

import type { ChatListRow } from '../../../convex/lib/types';

interface CourseMarkProps {
  row: ChatListRow;
  isSubCourse?: boolean;
}

const MARK_SIZE = 36;

const WASH_OPACITY = 0.12;

export const CourseMark = ({ row, isSubCourse = false }: CourseMarkProps) => {
  const colors = useColors();
  const { course, title } = row;
  const markColor = course?.accent ? readCourseMarkColor(course.accent) : colors.muted;
  const CourseIcon = isSubCourse ? CornerDownRight : readCourseIcon(title);
  const MarkIcon = course ? CourseIcon : MessageSquare;
  const washColor = course?.accent ? fadeColor(markColor, WASH_OPACITY) : colors.panel;
  return (
    <View style={[styles.mark, { backgroundColor: washColor }]}>
      {MarkIcon ? (
        <MarkIcon size={ICON_SIZE} color={markColor} strokeWidth={ICON_STROKE} />
      ) : (
        <AppText weight="medium" color={markColor}>
          {readChatInitials(title).slice(0, 1)}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  mark: { width: MARK_SIZE, height: MARK_SIZE, alignItems: 'center', justifyContent: 'center', borderRadius: 10 }
});
