import { Pressable, StyleSheet } from 'react-native';

import { useColors } from '../colors';
import { ICON_SIZE, ICON_STROKE, TOUCH_SIZE } from '../sizes';
import { AppText } from './AppText';

import type { LucideIcon } from 'lucide-react-native';

interface AppButtonProps {
  label: string;
  onPress: () => void;
  isPrimary?: boolean;
  isDisabled?: boolean;
  icon?: LucideIcon;
}

export const AppButton = ({ label, onPress, isPrimary = false, isDisabled = false, icon: Icon }: AppButtonProps) => {
  const colors = useColors();
  const ink = isPrimary ? colors.onAccent : colors.ink;
  const fill = isPrimary
    ? { backgroundColor: colors.accent, borderColor: colors.accent }
    : { backgroundColor: colors.ground, borderColor: colors.strongLine };
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [styles.button, fill, pressed && styles.pressed, isDisabled && styles.disabled]}
    >
      <AppText size="small" weight="medium" color={ink} numberOfLines={1} style={styles.label}>
        {label}
      </AppText>
      {Icon && <Icon size={ICON_SIZE} color={ink} strokeWidth={ICON_STROKE} />}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_SIZE,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderRadius: TOUCH_SIZE / 2
  },
  label: { flexShrink: 1 },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.45 }
});
