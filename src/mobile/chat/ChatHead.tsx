import { BookOpen } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { PAGE_PADDING } from '../sizes';

import type { ChatListRow } from '../../../convex/lib/types';

interface ChatHeadProps {
  row: ChatListRow | undefined;
  title: string;
}

export const ChatHead = ({ row, title }: ChatHeadProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const slug = row?.course?.kind === 'generated' && row.course.status.kind === 'ready' ? row.courseId : null;
  return (
    <View style={[styles.head, { borderBottomColor: colors.line }]}>
      <AppText accessibilityRole="header" weight="medium" numberOfLines={2} style={styles.title}>
        {title}
      </AppText>
      {!!slug && <AppButton label="Course" icon={BookOpen} onPress={() => navigate(`/g/${slug}`)} />}
    </View>
  );
};

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: PAGE_PADDING,
    paddingTop: 4,
    paddingBottom: 10,
    borderBottomWidth: 1
  },
  title: { flex: 1 }
});
