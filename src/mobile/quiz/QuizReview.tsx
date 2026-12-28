import { StyleSheet, View } from 'react-native';

import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { ResultMark } from '../components/ResultMark';
import { RichText } from '../components/RichText';

import type { QuizQuestion } from '../../../convex/lib/types';

interface QuizReviewProps {
  question: QuizQuestion;
  choice: number | undefined;
}

export const QuizReview = ({ question, choice }: QuizReviewProps) => {
  const colors = useColors();
  const isRight = choice === question.answer;
  const pickedOption = choice === undefined ? undefined : question.options[choice];
  return (
    <Card>
      <View style={styles.question}>
        <ResultMark isRight={isRight} />
        <RichText text={question.question} weight="medium" style={styles.text} />
      </View>
      {!isRight && pickedOption !== undefined && (
        <View>
          <AppText size="small" color={colors.wrong}>
            Your answer
          </AppText>
          <RichText text={pickedOption} color={colors.inkSoft} />
        </View>
      )}
      <View>
        <AppText size="small" color={colors.right}>
          Right answer
        </AppText>
        <RichText text={question.options[question.answer] ?? ''} color={colors.inkSoft} />
      </View>
      <RichText text={question.explain} size="small" color={colors.muted} />
    </Card>
  );
};

const styles = StyleSheet.create({ question: { flexDirection: 'row', gap: 10 }, text: { flex: 1 } });
