import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ConvexProvider } from 'convex/react';

import { useColorScheme } from '../../engine/colorScheme';
import { DEEPLY_BRAND } from '../../engine/theme';
import { ErrorBoundary } from '../../platform/ErrorBoundary';
import { useProgressSync } from '../../platform/progressSyncHooks';
import { ColorsContext } from '../colors';
import { readColors } from '../palette';
import { appClient, useSessionStatus } from '../session';
import { useAppStart, useIsProgressOwner } from '../sessionHooks';
import { AppButton } from './AppButton';
import { PageNotice } from './PageNotice';

import type { ReactNode } from 'react';
import type { Brand } from '../../../convex/lib/courseSchema';

const ProgressSync = () => {
  const status = useSessionStatus();
  useProgressSync(status === 'loading', status === 'signedIn');
  return null;
};

interface ColorsProviderProps {
  brand: Brand;
  children: ReactNode;
}

export const ColorsProvider = ({ brand, children }: ColorsProviderProps) => {
  const scheme = useColorScheme();
  const colors = useMemo(() => readColors(brand, scheme), [brand, scheme]);
  return (
    <ColorsContext value={colors}>
      <View style={[styles.screen, { backgroundColor: colors.ground }]}>{children}</View>
    </ColorsContext>
  );
};

interface AppScreenProps {
  children: ReactNode;
}

export const AppScreen = ({ children }: AppScreenProps) => {
  useAppStart();
  const isProgressOwner = useIsProgressOwner();
  const [attempt, setAttempt] = useState(0);
  const problem = (
    <PageNotice title="Deeply did not answer" message="Check your connection and try again.">
      <AppButton isPrimary label="Try again" onPress={() => setAttempt(attempt + 1)} />
    </PageNotice>
  );
  return (
    <ConvexProvider client={appClient}>
      {isProgressOwner && (
        <ErrorBoundary fallback={null}>
          <ProgressSync />
        </ErrorBoundary>
      )}
      <ColorsProvider brand={DEEPLY_BRAND}>
        <ErrorBoundary fallback={problem} resetKey={String(attempt)}>
          {children}
        </ErrorBoundary>
      </ColorsProvider>
    </ConvexProvider>
  );
};

const styles = StyleSheet.create({ screen: { flex: 1 } });
