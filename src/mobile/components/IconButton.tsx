import { Pressable, StyleSheet } from 'react-native';

import { useColors } from '../colors';
import { ICON_SIZE, ICON_STROKE, TOUCH_SIZE } from '../sizes';

import type { LucideIcon } from 'lucide-react-native';

interface IconButtonProps {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  isPrimary?: boolean;
  isDisabled?: boolean;
}

export const IconButton = ({ label, icon: Icon, onPress, isPrimary = false, isDisabled = false }: IconButtonProps) => {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary && { backgroundColor: colors.accent },
        pressed && styles.pressed,
        isDisabled && styles.disabled
      ]}
    >
      <Icon size={ICON_SIZE} color={isPrimary ? colors.onAccent : colors.inkSoft} strokeWidth={ICON_STROKE} />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  button: {
    width: TOUCH_SIZE,
    height: TOUCH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: TOUCH_SIZE / 2
  },
  pressed: { opacity: 0.6 },
  disabled: { opacity: 0.4 }
});
