import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { RichText } from '../components/RichText';

interface KeyTermsBlockProps {
  terms: { term: string; def: string }[];
}

export const KeyTermsBlock = ({ terms }: KeyTermsBlockProps) => {
  const colors = useColors();
  return (
    <Card style={styles.terms}>
      {terms.map(({ term, def: definition }) => (
        <View key={term} style={styles.term}>
          <AppText weight="medium">{term}</AppText>
          <RichText text={definition} color={colors.inkSoft} />
        </View>
      ))}
    </Card>
  );
};

const styles = StyleSheet.create({ terms: { gap: 14 }, term: { gap: 2 } });
