import { StyleSheet } from 'react-native';

import { PAGE_PADDING } from '../sizes';
import { AppText } from './AppText';

interface TabTitleProps {
  title: string;
}

export const TabTitle = ({ title }: TabTitleProps) => (
  <AppText accessibilityRole="header" size="heading" weight="strong" style={styles.title}>
    {title}
  </AppText>
);

const styles = StyleSheet.create({ title: { paddingHorizontal: PAGE_PADDING, paddingTop: 14, paddingBottom: 4 } });
