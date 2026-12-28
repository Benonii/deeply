import { memo } from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { QUOTE_PART_TYPE } from '../../../convex/lib/chatParts';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { CARD_RADIUS } from '../sizes';

import type { ChatQuoteData } from '../../../convex/lib/types';
import type { MessagePart, ShownMessage } from '../types';

interface UserMessageProps {
  message: ShownMessage;
}

const SentQuote = ({ quote }: { quote: Partial<ChatQuoteData> }) => {
  const colors = useColors();
  if (!quote.text) return null;
  return (
    <View style={styles.quote}>
      <View style={[styles.quoted, { borderLeftColor: colors.strongLine }]}>
        <AppText size="small" color={colors.muted}>
          {quote.text}
        </AppText>
      </View>
      {quote.note ? <AppText>{quote.note}</AppText> : null}
    </View>
  );
};

const PartView = ({ part }: { part: MessagePart }) => {
  if (part.type === 'text' && part.text) return <AppText selectable>{String(part.text)}</AppText>;
  if (part.type === QUOTE_PART_TYPE) return <SentQuote quote={part.data as Partial<ChatQuoteData>} />;
  if (part.type === 'file' && typeof part.url === 'string' && part.url !== '')
    return (
      <Image
        accessibilityLabel="Attached image"
        source={{ uri: part.url }}
        resizeMode="contain"
        style={styles.picture}
      />
    );
  return null;
};

export const UserMessage = memo(({ message }: UserMessageProps) => {
  const colors = useColors();
  return (
    <View style={[styles.bubble, { backgroundColor: colors.panel }]}>
      {message.parts.map((part, index) => (
        <PartView key={index} part={part} />
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  bubble: {
    maxWidth: '88%',
    gap: 8,
    alignSelf: 'flex-end',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20
  },
  quote: { gap: 6 },
  quoted: { paddingLeft: 10, borderLeftWidth: 2 },
  picture: { width: 220, height: 160, borderRadius: CARD_RADIUS }
});
