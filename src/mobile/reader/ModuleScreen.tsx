import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { MessageCircle } from 'lucide-react-native';

import { useColors } from '../colors';
import { useCourseChatOpener, useCourseLesson } from '../courseHooks';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { PageNotice } from '../components/PageNotice';
import { LessonContext } from '../../engine/lesson';
import { PAGE_PADDING } from '../sizes';
import { BlockView } from './BlockView';
import { listReaderRows } from './readerRows';
import { ModuleEnd } from './ModuleEnd';
import { ReaderActionsContext } from './readerActions';

import type { ListRenderItemInfo } from 'react-native';
import type { ShellCourse, ShellModule } from '../../platform/model';
import type { ReaderRow } from './readerRows';

interface ModuleScreenProps {
  course: ShellCourse;
  courseModule: ShellModule;
  slug: string;
}

const FIRST_ROWS = 8;

const KEPT_SCREENS = 15;

const readRowKey = (row: ReaderRow) => row.key;

const showRow = ({ item: row }: ListRenderItemInfo<ReaderRow>) =>
  row.kind === 'title' ? (
    <AppText accessibilityRole="header" size="title" weight="strong" style={styles.sectionTitle}>
      {row.title}
    </AppText>
  ) : (
    <BlockView block={row.block} blockPath={row.blockPath} />
  );

const ModuleHead = ({
  course,
  courseModule,
  onOpenChat
}: Pick<ModuleScreenProps, 'course' | 'courseModule'> & {
  onOpenChat: () => void;
}) => {
  const colors = useColors();
  return (
    <View style={styles.head}>
      <AppText size="small" color={colors.muted}>
        {course.isBrief ? 'Brief' : `Module ${courseModule.n} of ${course.modules.length}`}, {courseModule.minutes} min
      </AppText>
      <AppText accessibilityRole="header" size="heading" weight="strong">
        {courseModule.title}
      </AppText>
      <AppText color={colors.inkSoft}>{courseModule.summary}</AppText>
      <View style={styles.headActions}>
        <AppButton label="Ask in the chat" icon={MessageCircle} onPress={onOpenChat} />
      </View>
    </View>
  );
};

export const ModuleScreen = ({ course, courseModule, slug }: ModuleScreenProps) => {
  const lesson = useCourseLesson(course, courseModule.id);
  const { openChat, answerInChat } = useCourseChatOpener(course, slug, courseModule.id);
  const { pack } = courseModule;
  const rows = useMemo(() => (pack ? listReaderRows(pack) : []), [pack]);
  if (!pack)
    return (
      <PageNotice
        title={courseModule.title}
        message={
          courseModule.status === 'failed' ? 'This module could not be written.' : 'This module is being written.'
        }
      />
    );
  return (
    <LessonContext value={lesson}>
      <ReaderActionsContext value={{ answerInChat: (subjectId) => void answerInChat(subjectId) }}>
        <FlatList
          data={rows}
          keyExtractor={readRowKey}
          renderItem={showRow}
          initialNumToRender={FIRST_ROWS}
          windowSize={KEPT_SCREENS}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <ModuleHead course={course} courseModule={courseModule} onOpenChat={() => void openChat()} />
          }
          ListFooterComponent={<ModuleEnd course={course} courseModule={courseModule} pack={pack} slug={slug} />}
        />
      </ReaderActionsContext>
    </LessonContext>
  );
};

const styles = StyleSheet.create({
  content: { gap: 16, paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 40 },
  head: { gap: 8 },
  headActions: { flexDirection: 'row', paddingTop: 4 },
  sectionTitle: { paddingTop: 20 }
});
