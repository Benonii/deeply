import { ArrowUpRight, LogOut } from 'lucide-react-native';
import { useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { serverUrl } from '@farm.js/native';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { PLAN_NAMES } from '../../lib/allowance';
import { formatResetMoment, readWeekProgress } from '../../settings/usagePace';
import { showToast } from '../../engine/toast';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { SkeletonList } from '../components/Skeleton';
import { endSession, useSessionStatus } from '../session';
import { PAGE_PADDING } from '../sizes';
import { AppearancePicker } from './AppearancePicker';
import { SignInPanel } from './SignInPanel';

import type { AccountProfile, SpendingView } from '../../types';

const SIGN_OUT_FAILED_MESSAGE = "Couldn't sign out. Check your connection.";

const WeeklyUsageCard = () => {
  const colors = useColors();
  const spending = useQuery(anyApi.spending.mine, {}) as SpendingView | null | undefined;
  if (!spending) return null;
  return (
    <Card>
      <AppText size="small" weight="medium" color={colors.muted}>
        {PLAN_NAMES[spending.plan]} plan
      </AppText>
      <AppText size="heading" weight="strong">
        {readWeekProgress(spending, Date.now()).usedPercent}% used this week
      </AppText>
      <AppText size="small" color={colors.muted}>
        Resets {formatResetMoment(spending.resetsAt)}
      </AppText>
    </Card>
  );
};

const SignedInPanel = ({ profile }: { profile: AccountProfile }) => {
  const colors = useColors();
  const [isLeaving, setIsLeaving] = useState(false);
  const signOut = async () => {
    setIsLeaving(true);
    try {
      await endSession();
    } catch {
      showToast(SIGN_OUT_FAILED_MESSAGE);
      setIsLeaving(false);
    }
  };
  const openWebsite = () => {
    Linking.openURL(serverUrl('/account')).catch(() => {});
  };
  return (
    <>
      <View>
        <AppText accessibilityRole="header" size="title" weight="strong">
          {profile.name || 'Your account'}
        </AppText>
        <AppText size="small" color={colors.muted}>
          {profile.email}
        </AppText>
      </View>
      <WeeklyUsageCard />
      <AppearancePicker />
      <AppButton label="More on the website" icon={ArrowUpRight} onPress={openWebsite} />
      <AppButton label="Sign out" icon={LogOut} isDisabled={isLeaving} onPress={() => void signOut()} />
    </>
  );
};

const AccountPanel = () => {
  const status = useSessionStatus();
  const profile = useQuery(anyApi.wallet.me) as AccountProfile | null | undefined;
  if (status === 'signedOut')
    return (
      <>
        <SignInPanel />
        <AppearancePicker />
      </>
    );
  if (status === 'loading' || !profile) return <SkeletonList rowCount={4} rowHeight={56} />;
  return <SignedInPanel profile={profile} />;
};

export const AccountScreen = () => (
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
    <AccountPanel />
  </ScrollView>
);

const styles = StyleSheet.create({
  content: { gap: 20, paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 40 }
});
