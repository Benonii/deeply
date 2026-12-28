import { StyleSheet, View } from 'react-native';

import { COLOR_SCHEME_CHOICES } from '../../account/colorSchemeOptions';
import { saveColorSchemeChoice, useColorSchemeChoice } from '../../engine/colorScheme';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { SegmentPicker } from '../components/SegmentPicker';

export const AppearancePicker = () => {
  const colors = useColors();
  const currentChoice = useColorSchemeChoice();
  return (
    <View style={styles.appearance}>
      <AppText size="small" weight="medium" color={colors.muted}>
        Appearance
      </AppText>
      <SegmentPicker options={COLOR_SCHEME_CHOICES} chosen={currentChoice} onChoose={saveColorSchemeChoice} />
    </View>
  );
};

const styles = StyleSheet.create({ appearance: { gap: 10 } });
