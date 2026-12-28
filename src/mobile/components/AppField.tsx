import { StyleSheet, TextInput } from 'react-native';

import { useColors } from '../colors';
import { FIELD_RADIUS, FONTS, TEXT_SIZES, TOUCH_SIZE } from '../sizes';

import type { TextInputProps } from 'react-native';

interface AppFieldProps extends TextInputProps {
  label: string;
}

export const AppField = ({ label, style, ...inputProps }: AppFieldProps) => {
  const colors = useColors();
  return (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={colors.muted}
      selectionColor={colors.accent}
      cursorColor={colors.accent}
      {...inputProps}
      style={[styles.field, { color: colors.ink, borderColor: colors.strongLine }, style]}
    />
  );
};

const styles = StyleSheet.create({
  field: {
    minHeight: TOUCH_SIZE,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: TEXT_SIZES.body,
    borderWidth: 1,
    borderRadius: FIELD_RADIUS
  }
});
