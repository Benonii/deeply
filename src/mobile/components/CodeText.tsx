import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { tokenize } from '../../engine/tokenize';
import { useColors } from '../colors';
import { AppText } from './AppText';

import type { TokenClass } from '../../types';
import type { Colors } from '../types';

const TOKEN_COLORS: Record<TokenClass, keyof Colors> = {
  'tk-com': 'comment',
  'tk-str': 'quoted',
  'tk-num': 'number',
  'tk-fn': 'functionName',
  'tk-kw': 'keyword',
  'tk-ctx': 'keyword',
  'tk-type': 'typeName'
};

interface CodeTextProps {
  code: string;
  language: string;
}

export const CodeText = ({ code, language }: CodeTextProps) => {
  const colors = useColors();
  const tokens = useMemo(() => tokenize(code, language), [code, language]);
  return (
    <View style={{ backgroundColor: colors.raised }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.content}>
        <AppText selectable size="small" weight="code">
          {tokens.map((token) =>
            token.className ? (
              <AppText key={token.start} size="small" weight="code" color={colors[TOKEN_COLORS[token.className]]}>
                {token.text}
              </AppText>
            ) : (
              token.text
            )
          )}
        </AppText>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({ content: { padding: 14 } });
