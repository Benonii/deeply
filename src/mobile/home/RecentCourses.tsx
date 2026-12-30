import { Pressable, StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { listRecentCourseRows } from '../../chat/chatRows';
import { readCoursePercent } from '../../courses/courseList';
import { readChatPath } from '../../lib/routes';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { CourseMark } from '../components/CourseMark';
import { SkeletonList } from '../components/Skeleton';
import { useChatRows } from '../courseHooks';
import { CARD_RADIUS } from '../sizes';

export const RecentCourses = () => {
  const colors = useColors();
  const navigate = useNavigate();
  const { rows } = useChatRows();
  if (rows === undefined) return <SkeletonList rowCount={3} rowHeight={62} />;
  const recentRows = listRecentCourseRows(rows);
  if (recentRows.length === 0) return null;
  return (
    <View style={styles.recent}>
      <AppText size="small" weight="medium" color={colors.muted}>
        Jump back in
      </AppText>
      {recentRows.map((row) => (
        <Pressable
          key={String(row.id)}
          accessibilityRole="button"
          onPress={() => navigate(readChatPath(String(row.id)))}
          style={({ pressed }) => [styles.card, { borderColor: colors.line }, pressed && styles.pressed]}
        >
          <CourseMark row={row} />
          <AppText weight="medium" numberOfLines={2} style={styles.title}>
            {row.title}
          </AppText>
          <AppText size="small" color={colors.muted}>
            {readCoursePercent(row) ?? 0}%
          </AppText>
        </Pressable>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  recent: { gap: 10 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderWidth: 1,
    borderRadius: CARD_RADIUS
  },
  title: { flex: 1 },
  pressed: { opacity: 0.6 }
});
