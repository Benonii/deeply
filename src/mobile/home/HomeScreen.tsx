import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { Composer } from '../chat/Composer';
import { useNewChat } from '../chat/newChat';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { useSessionStatus } from '../session';
import { PAGE_PADDING } from '../sizes';
import { RecentCourses } from './RecentCourses';

import type { AccountProfile } from '../../types';

function readGreeting(profile: AccountProfile | null | undefined): string {
  const firstName = profile?.name?.trim().split(/\s+/)[0];
  return firstName ? `Hey ${firstName}, what are we learning today?` : 'What are we learning today?';
}

export const HomeScreen = () => {
  const colors = useColors();
  const navigate = useNavigate();
  const status = useSessionStatus();
  const profile = useQuery(anyApi.wallet.me) as AccountProfile | null | undefined;
  const { askInNewChat, isStarting } = useNewChat();
  return (
    <ScrollView
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.content}
    >
      <View style={styles.welcome}>
        <AppText accessibilityRole="header" size="heading" weight="strong" style={styles.centered}>
          The unstoppable urge to learn everything
        </AppText>
        <AppText color={colors.muted} style={styles.centered}>
          {readGreeting(profile)}
        </AppText>
      </View>
      {status === 'signedOut' ? (
        <View style={styles.signIn}>
          <AppButton isPrimary label="Sign in to start" onPress={() => navigate('/account')} />
        </View>
      ) : (
        <>
          <Composer
            placeholder="Ask, or name a topic"
            isBusy={isStarting || status === 'loading'}
            onSend={askInNewChat}
          />
          <RecentCourses />
        </>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: { flexGrow: 1, gap: 24, paddingHorizontal: PAGE_PADDING, paddingVertical: 24 },
  welcome: { gap: 10, paddingTop: 48 },
  centered: { textAlign: 'center' },
  signIn: { alignItems: 'center' }
});
