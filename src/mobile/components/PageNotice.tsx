import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from './AppText';

import type { ReactNode } from 'react';

interface PageNoticeProps {
  title: string;
  message?: string;
  children?: ReactNode;
}

export const PageNotice = ({ title, message, children }: PageNoticeProps) => {
  const colors = useColors();
  return (
    <View style={styles.notice}>
      <AppText size="large" weight="medium" style={styles.centered}>
        {title}
      </AppText>
      {message !== undefined && (
        <AppText size="small" color={colors.muted} style={styles.centered}>
          {message}
        </AppText>
      )}
      {children}
    </View>
  );
};

const styles = StyleSheet.create({
  notice: { alignItems: 'center', gap: 12, paddingHorizontal: 24, paddingVertical: 48 },
  centered: { textAlign: 'center' }
});
