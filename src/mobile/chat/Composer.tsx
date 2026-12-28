import { ArrowUp, Square } from 'lucide-react-native';
import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { readMessageCapMessage } from '../../../convex/lib/chat';
import { useColors } from '../colors';
import { IconButton } from '../components/IconButton';
import { FONTS, TEXT_SIZES, TOUCH_SIZE } from '../sizes';
import { CardNote } from './cards/CardNote';

import type { ChatMessageAllowance } from '../../../convex/lib/types';

interface ComposerProps {
  placeholder: string;
  isReplying?: boolean;
  isBusy?: boolean;
  onSend: (text: string) => void | Promise<boolean>;
  onStop?: () => void;
}

const LARGEST_HEIGHT = 160;

export const Composer = ({ placeholder, isReplying = false, isBusy = false, onSend, onStop }: ComposerProps) => {
  const colors = useColors();
  const [text, setText] = useState('');
  const allowance = useQuery(anyApi.chat.allowance.mine, {}) as ChatMessageAllowance | null | undefined;
  if (allowance && !allowance.isAllowed) return <CardNote text={readMessageCapMessage(allowance.retryAfterMs)} />;
  const typedText = text.trim();
  const send = async () => {
    const isSent = await onSend(typedText);
    if (isSent !== false) setText('');
  };
  return (
    <View style={[styles.box, { borderColor: colors.strongLine, backgroundColor: colors.ground }]}>
      <TextInput
        multiline
        accessibilityLabel="Message"
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        selectionColor={colors.accent}
        cursorColor={colors.accent}
        value={text}
        onChangeText={setText}
        style={[styles.field, { color: colors.ink }]}
      />
      {isReplying && onStop ? (
        <IconButton isPrimary label="Stop the reply" icon={Square} onPress={onStop} />
      ) : (
        <IconButton
          isPrimary
          label="Send"
          icon={ArrowUp}
          isDisabled={typedText === '' || isBusy}
          onPress={() => void send()}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 6,
    padding: 5,
    borderWidth: 1,
    borderRadius: (TOUCH_SIZE + 12) / 2
  },
  field: {
    flex: 1,
    minHeight: TOUCH_SIZE,
    maxHeight: LARGEST_HEIGHT,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: FONTS.regular,
    fontSize: TEXT_SIZES.body
  }
});
