import { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { LessonContext, NO_LESSON } from '../../engine/lesson';
import { buildTermIndex } from '../../engine/lessonIndex';
import { useGeneratedCourse } from '../../platform/generatedCourseHooks';
import { AppButton } from '../components/AppButton';
import { PageNotice } from '../components/PageNotice';
import { SkeletonList } from '../components/Skeleton';
import { useChatRows } from '../courseHooks';
import { PAGE_PADDING } from '../sizes';
import { CardNote } from './cards/CardNote';
import { LiveRequestCard } from './cards/CourseCards';
import { ChatContext } from './chatContext';
import { ChatHead } from './ChatHead';
import { Composer } from './Composer';
import { askQuestion, startTurn, stopTurn, useLiveTurn } from './liveTurns';
import { MessageList } from './MessageList';
import { findLastQuestion, listShownMessages, readReplyNotice } from './shownMessages';

import type { ChatListRow, ChatWithMessages, QuizReviewStatus } from '../../../convex/lib/types';
import type { ShownMessage } from '../types';

interface ChatScreenProps {
  chatId: string;
}

const NO_MESSAGES: ShownMessage[] = [];

function useLessonOfChat(row: ChatListRow | undefined) {
  const course = useGeneratedCourse(row?.course?.kind === 'generated' ? row.courseId : null);
  return useMemo(() => {
    if (!course) return NO_LESSON;
    const terms = buildTermIndex(course.modules, null);
    return { ...NO_LESSON, courseId: course.id, basePath: course.base, terms };
  }, [course]);
}

export const ChatScreen = ({ chatId }: ChatScreenProps) => {
  const chat = useQuery(anyApi.chats.get, { chatId }) as ChatWithMessages | null | undefined;
  const review = useQuery(anyApi.quizzes.reviewStatus, { chatId }) as QuizReviewStatus | undefined;
  const turn = useLiveTurn(chatId);
  const { rowsByID } = useChatRows();
  const row = rowsByID.get(chatId);
  const lesson = useLessonOfChat(row);
  const shownChat = useMemo(() => ({ chatId, row }), [chatId, row]);
  const savedMessages = (chat?.messages as ShownMessage[] | undefined) ?? NO_MESSAGES;
  const messages = useMemo(() => listShownMessages(savedMessages, turn), [savedMessages, turn]);
  if (chat === null) return <PageNotice title="This chat is not there" message="It may have been deleted." />;
  const notice = readReplyNotice(savedMessages, turn);
  const isReplying = turn?.status === 'streaming';
  const isWaiting = isReplying && (turn.reply?.parts.length ?? 0) === 0;
  const retry = () => {
    const lastQuestion = findLastQuestion(messages);
    if (lastQuestion) startTurn(chatId, lastQuestion.question, lastQuestion.previousMessage);
  };
  return (
    <ChatContext value={shownChat}>
      <LessonContext value={lesson}>
        <ChatHead row={row} title={row?.title ?? chat?.chat.title ?? ''} />
        <View style={styles.messages}>
          {chat === undefined && messages.length === 0 ? (
            <View style={styles.loading}>
              <SkeletonList rowCount={5} rowHeight={56} />
            </View>
          ) : (
            <MessageList messages={messages}>
              {messages.length === 0 && !!row?.requestId && <LiveRequestCard requestId={row.requestId} />}
              {messages.length === 0 && <CardNote text="Ask anything about this. Your messages show up here." />}
              {isWaiting && <CardNote text="Thinking" />}
              {review?.isReviewing && <CardNote text="Quiz done, reviewing" />}
              {notice && <CardNote isProblem text={notice.message} />}
              {notice?.canRetry && <AppButton label="Retry" onPress={retry} />}
            </MessageList>
          )}
        </View>
        <View style={styles.dock}>
          <Composer
            placeholder="Ask anything"
            isReplying={isReplying}
            isBusy={chat === undefined}
            onSend={(text) => askQuestion(chatId, text, messages.at(-1) ?? null)}
            onStop={() => stopTurn(chatId)}
          />
        </View>
      </LessonContext>
    </ChatContext>
  );
};

const styles = StyleSheet.create({
  messages: { flex: 1 },
  loading: { padding: PAGE_PADDING },
  dock: { paddingHorizontal: 12, paddingTop: 6, paddingBottom: 10 }
});
