import { useState } from 'react';
import { Linking } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { readInlineTokens } from '../../../convex/lib/inlineTokens';
import { useLesson } from '../../engine/lesson';
import { useColors } from '../colors';
import { FONTS } from '../sizes';
import { AppText } from './AppText';
import { TermSheet } from './TermSheet';

import type { ComponentProps, ReactNode } from 'react';
import type { TextStyle } from 'react-native';
import type { InlineToken } from '../../../convex/lib/types';
import type { LessonTerm } from '../../types';

interface RichTextProps extends ComponentProps<typeof AppText> {
  text: string;
}

interface OpenDefinition {
  name: string;
  definition: string;
  term: LessonTerm | null;
}

type PressableToken = Extract<InlineToken, { kind: 'link' | 'term' | 'definition' }>;

const EMPHASIS: TextStyle = { fontStyle: 'italic' };

export const RichText = ({ text, ...textProps }: RichTextProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const { terms } = useLesson();
  const [openDefinition, setOpenDefinition] = useState<OpenDefinition | null>(null);

  const openLink = (href: string) => {
    if (href.startsWith('/')) navigate(href);
    else Linking.openURL(href).catch(() => {});
  };
  const readPress = (token: PressableToken): (() => void) | undefined => {
    if (token.kind === 'link') return () => openLink(token.href);
    if (token.kind === 'definition')
      return () => setOpenDefinition({ name: token.text, definition: token.definition, term: null });
    const term = terms.get(token.termId);
    return term && (() => setOpenDefinition({ name: term.term, definition: term.definition, term }));
  };
  const readLabel = (token: InlineToken) =>
    token.kind === 'term' && token.text === token.termId ? (terms.get(token.termId)?.term ?? token.text) : token.text;
  const readStyle = (token: InlineToken): TextStyle | undefined => {
    if (token.kind === 'emphasis') return EMPHASIS;
    if (token.kind === 'code') return { fontFamily: FONTS.code, backgroundColor: colors.panel, color: colors.ink };
    if (token.kind === 'link') return { color: colors.accentInk, textDecorationLine: 'underline' };
    return undefined;
  };

  const renderTokens = (markedText: string, weight: RichTextProps['weight']): ReactNode[] =>
    readInlineTokens(markedText).map((token, index) => {
      if (token.kind === 'text') return token.text;
      if (token.kind === 'citation') return null;
      const isPressable = token.kind === 'link' || token.kind === 'term' || token.kind === 'definition';
      const onPress = isPressable ? readPress(token) : undefined;
      const isTerm = onPress !== undefined && token.kind !== 'link';
      return (
        <AppText
          key={index}
          size={textProps.size}
          weight={token.kind === 'bold' ? 'strong' : weight}
          color={textProps.color}
          accessibilityRole={onPress && 'link'}
          onPress={onPress}
          style={[
            readStyle(token),
            isTerm && {
              color: colors.ink,
              textDecorationLine: 'underline',
              textDecorationStyle: 'dotted',
              textDecorationColor: colors.accentInk
            }
          ]}
        >
          {token.kind === 'bold' || token.kind === 'emphasis'
            ? renderTokens(token.text, token.kind === 'bold' ? 'strong' : weight)
            : readLabel(token)}
        </AppText>
      );
    });

  return (
    <>
      <AppText {...textProps}>{renderTokens(text, textProps.weight)}</AppText>
      {openDefinition && <TermSheet {...openDefinition} onClose={() => setOpenDefinition(null)} />}
    </>
  );
};
