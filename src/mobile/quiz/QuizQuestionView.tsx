import { StyleSheet, View } from 'react-native';

import { RichText } from '../components/RichText';
import { ChoiceOption } from '../reader/ChoiceOption';

import type { QuizQuestion } from '../../../convex/lib/types';

interface QuizQuestionViewProps {
  question: QuizQuestion;
  choice: number | undefined;
  onPick: (choice: number) => void;
}

export const QuizQuestionView = ({ question, choice, onPick }: QuizQuestionViewProps) => (
  <View style={styles.question}>
    <RichText text={question.question} size="large" weight="medium" />
    <View accessibilityRole="radiogroup" style={styles.options}>
      {question.options.map((option, index) => (
        <ChoiceOption
          key={index}
          text={option}
          index={index}
          state={choice === index ? 'picked' : 'open'}
          onPress={() => onPick(index)}
        />
      ))}
    </View>
  </View>
);

const styles = StyleSheet.create({ question: { gap: 16 }, options: { gap: 10 } });
