import { useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppButton } from '../components/AppButton';
import { PAGE_PADDING } from '../sizes';
import { AssistantMessage } from './AssistantMessage';
import { UserMessage } from './UserMessage';

import type { ReactNode } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from 'react-native';
import type { ShownMessage } from '../types';

interface MessageListProps {
  messages: ShownMessage[];
  children: ReactNode;
}

const SHOWN_STEP = 16;

const END_ZONE = 80;

export const MessageList = ({ messages, children }: MessageListProps) => {
  const scroller = useRef<ScrollViewInstance>(null);
  const isFollowing = useRef(true);
  const lastQuestionID = useRef<string | undefined>(undefined);
  const [shownCount, setShownCount] = useState(SHOWN_STEP);
  const questionID = messages.filter((message) => message.role === 'user').at(-1)?.id;
  const showEnd = () => scroller.current?.scrollToEnd({ animated: false });
  const followEnd = () => {
    const hasNewQuestion = questionID !== lastQuestionID.current;
    lastQuestionID.current = questionID;
    if (hasNewQuestion) isFollowing.current = true;
    if (!isFollowing.current) return;
    showEnd();
    requestAnimationFrame(showEnd);
  };
  const noteScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = nativeEvent;
    if (contentSize.height - contentOffset.y - layoutMeasurement.height < END_ZONE) isFollowing.current = true;
  };
  const stopFollowing = () => {
    isFollowing.current = false;
  };
  return (
    <ScrollView
      ref={scroller}
      keyboardShouldPersistTaps="handled"
      maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
      scrollEventThrottle={32}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.messages}
      onScroll={noteScroll}
      onScrollBeginDrag={stopFollowing}
      onContentSizeChange={followEnd}
      onLayout={followEnd}
    >
      {messages.length > shownCount && (
        <AppButton label="Show earlier messages" onPress={() => setShownCount(shownCount + SHOWN_STEP)} />
      )}
      {messages.slice(-shownCount).map((message) => (
        <View key={message.id}>
          {message.role === 'user' ? <UserMessage message={message} /> : <AssistantMessage message={message} />}
        </View>
      ))}
      {children}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  messages: { gap: 22, paddingHorizontal: PAGE_PADDING, paddingTop: 16, paddingBottom: 24 }
});
