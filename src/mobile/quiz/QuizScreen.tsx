import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { LessonContext } from '../../engine/lesson';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { PageNotice } from '../components/PageNotice';
import { SkeletonList } from '../components/Skeleton';
import { useCourseChatOpener, useCourseLesson, useLatestQuizResult } from '../courseHooks';
import { PAGE_PADDING } from '../sizes';
import { QuizForm } from './QuizForm';

import type { ShellCourse, ShellModule } from '../../platform/model';

interface QuizScreenProps {
  course: ShellCourse;
  courseModule: ShellModule;
  slug: string;
}

export const QuizScreen = ({ course, courseModule, slug }: QuizScreenProps) => {
  const lesson = useCourseLesson(course, courseModule.id);
  const { findChat } = useCourseChatOpener(course, slug, courseModule.id);
  const [chatId, setChatId] = useState<string | null>(null);
  const [hasFailed, setHasFailed] = useState(false);
  const latestResult = useLatestQuizResult(chatId, courseModule.id);
  const isWaiting = chatId === null && !hasFailed;
  useEffect(() => {
    if (!isWaiting) return;
    let isShown = true;
    findChat().then((foundChatId) => {
      if (!isShown) return;
      setChatId(foundChatId);
      setHasFailed(foundChatId === null);
    });
    return () => {
      isShown = false;
    };
  }, [isWaiting, findChat]);
  const { pack } = courseModule;
  if (!pack) return <PageNotice title="This module is not ready yet" />;
  if (hasFailed)
    return (
      <PageNotice title="The quiz did not open" message="Check your connection.">
        <AppButton label="Try again" onPress={() => setHasFailed(false)} />
      </PageNotice>
    );
  return (
    <LessonContext value={lesson}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AppText accessibilityRole="header" size="title" weight="strong">
          {courseModule.title}
        </AppText>
        {chatId === null || latestResult === undefined ? (
          <SkeletonList rowCount={4} rowHeight={52} />
        ) : (
          <QuizForm chatId={chatId} course={course} pack={pack} latestResult={latestResult} />
        )}
      </ScrollView>
    </LessonContext>
  );
};

const styles = StyleSheet.create({
  content: { gap: 16, paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 40 }
});
