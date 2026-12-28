import { ArrowRight, RotateCcw } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';

import { readQuizHeadline } from '../../chat/paneQuizResult';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { QuizReview } from './QuizReview';

import type { QuizQuestion } from '../../../convex/lib/types';
import type { PaneQuizNextModule } from '../../types';

interface QuizDoneProps {
  questions: QuizQuestion[];
  choices: Record<string, number>;
  correct: number;
  total: number;
  nextModule: PaneQuizNextModule | null;
  onOpenModule: (moduleId: string) => void;
  onOpenChat: () => void;
  onRetake: () => void;
}

export const QuizDone = ({
  questions,
  choices,
  correct,
  total,
  nextModule,
  onOpenModule,
  onOpenChat,
  onRetake
}: QuizDoneProps) => {
  const colors = useColors();
  return (
    <View style={styles.done}>
      <AppText accessibilityRole="header" size="heading" weight="strong">
        {correct} of {total} right
      </AppText>
      <AppText color={colors.inkSoft}>{readQuizHeadline(correct, total)} Your tutor goes over it in the chat.</AppText>
      <AppButton isPrimary label="Go over it in the chat" icon={ArrowRight} onPress={onOpenChat} />
      {nextModule && <AppButton label={`Next: ${nextModule.title}`} onPress={() => onOpenModule(nextModule.id)} />}
      <AppButton label="Take it again" icon={RotateCcw} onPress={onRetake} />
      <View style={styles.review}>
        {questions.map((question) => (
          <QuizReview key={question.id} question={question} choice={choices[question.id]} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({ done: { gap: 12 }, review: { gap: 12, paddingTop: 12 } });
