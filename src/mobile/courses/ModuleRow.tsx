import { Check, ChevronRight } from 'lucide-react-native';
import { Pressable, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { ICON_SIZE, ICON_STROKE } from '../sizes';

import type { ShellModule } from '../../platform/model';

interface ModuleRowProps {
  courseModule: ShellModule;
  isDone: boolean;
  onOpen: (moduleId: string) => void;
}

function readModuleState({ status, minutes }: ShellModule): string {
  if (status === 'ready') return `${minutes} min`;
  return status === 'failed' ? 'Could not be written' : 'Being written';
}

export const ModuleRow = ({ courseModule, isDone, onOpen }: ModuleRowProps) => {
  const colors = useColors();
  const isReady = courseModule.status === 'ready';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !isReady }}
      disabled={!isReady}
      onPress={() => onOpen(courseModule.id)}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: colors.line },
        pressed && { backgroundColor: colors.raised },
        !isReady && styles.waiting
      ]}
    >
      <AppText size="small" color={colors.muted} style={styles.number}>
        {String(courseModule.n).padStart(2, '0')}
      </AppText>
      <View style={styles.words}>
        <AppText weight="medium">{courseModule.title}</AppText>
        <AppText size="small" color={colors.muted}>
          {readModuleState(courseModule)}
        </AppText>
      </View>
      {isDone ? (
        <Check size={ICON_SIZE} color={colors.right} accessibilityLabel="Done" />
      ) : (
        <ChevronRight size={ICON_SIZE} color={colors.muted} strokeWidth={ICON_STROKE} />
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14, borderBottomWidth: 1 },
  number: { width: 24 },
  words: { flex: 1, gap: 2 },
  waiting: { opacity: 0.5 }
});
