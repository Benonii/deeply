import { Pressable, StyleSheet, View } from 'react-native';

import { useLesson } from '../../engine/lesson';
import { useQuickCheckAnswer } from '../../engine/quickCheckHooks';
import { useColors } from '../colors';
import { AppText } from '../components/AppText';
import { Card } from '../components/Card';
import { RichText } from '../components/RichText';
import { ChoiceOption } from './ChoiceOption';

import type { Block } from '../../../convex/lib/courseSchema';
import type { OptionState } from './ChoiceOption';

interface QuickCheckProps {
  block: Extract<Block, { type: 'check' }>;
  subjectID: string;
}

function readOptionState(index: number, pick: number | null, answer: number): OptionState {
  if (pick === null) return 'open';
  if (index === answer) return 'right';
  return index === pick ? 'wrong' : 'dimmed';
}

export const QuickCheck = ({ block, subjectID }: QuickCheckProps) => {
  const colors = useColors();
  const { recordActivity } = useLesson();
  const { q: question, options, answer, explain, conceptId } = block;
  const { pick, choose, clear } = useQuickCheckAnswer({ checkId: subjectID, question, optionCount: options.length });
  const answerWith = (choice: number) => {
    const isCorrect = choice === answer;
    choose(choice, isCorrect);
    if (conceptId)
      recordActivity({ conceptId, subjectId: subjectID, detail: { kind: 'quizAnswer', choice, isCorrect } });
  };
  return (
    <Card>
      <AppText size="small" weight="medium" color={colors.muted}>
        Quick check
      </AppText>
      <RichText text={question} weight="medium" />
      <View style={styles.options}>
        {options.map((option, index) => (
          <ChoiceOption
            key={index}
            text={option}
            index={index}
            state={readOptionState(index, pick, answer)}
            isDisabled={pick !== null}
            onPress={() => answerWith(index)}
          />
        ))}
      </View>
      {pick !== null && (
        <View style={styles.explanation} accessibilityLiveRegion="polite">
          <AppText weight="medium" color={pick === answer ? colors.right : colors.wrong}>
            {pick === answer ? 'Correct.' : 'Not quite.'}
          </AppText>
          <RichText text={explain} color={colors.inkSoft} />
          <Pressable accessibilityRole="button" hitSlop={12} onPress={clear} style={styles.again}>
            <AppText size="small" weight="medium" color={colors.accentInk}>
              Try again
            </AppText>
          </Pressable>
        </View>
      )}
    </Card>
  );
};

const styles = StyleSheet.create({
  options: { gap: 8 },
  explanation: { gap: 4 },
  again: { alignSelf: 'flex-start', paddingVertical: 8 }
});
