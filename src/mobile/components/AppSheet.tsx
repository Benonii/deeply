import { X } from 'lucide-react-native';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { PAGE_PADDING } from '../sizes';
import { AppText } from './AppText';
import { IconButton } from './IconButton';

import type { ReactNode } from 'react';

interface AppSheetProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

const BOTTOM_ROOM = 48;

export const AppSheet = ({ title, onClose, children }: AppSheetProps) => {
  const colors = useColors();
  return (
    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior="padding" style={[styles.window, { backgroundColor: colors.scrim }]}>
        <Pressable accessibilityLabel="Close" onPress={onClose} style={styles.behind} />
        <View style={[styles.sheet, { backgroundColor: colors.ground, borderColor: colors.line }]}>
          <View style={styles.top}>
            <AppText accessibilityRole="header" size="large" weight="strong" style={styles.title}>
              {title}
            </AppText>
            <IconButton label="Close" icon={X} onPress={onClose} />
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.content}
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  window: { flex: 1, justifyContent: 'flex-end' },
  behind: { flex: 1, minHeight: 64 },
  sheet: {
    flexShrink: 1,
    paddingBottom: BOTTOM_ROOM,
    borderWidth: 1,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24
  },
  top: { flexDirection: 'row', alignItems: 'center', paddingLeft: PAGE_PADDING, paddingRight: 8, paddingTop: 10 },
  title: { flex: 1 },
  content: { gap: 14, paddingHorizontal: PAGE_PADDING, paddingTop: 8 }
});
