import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { useColors } from '../../colors';
import { AppButton } from '../../components/AppButton';
import { AppText } from '../../components/AppText';
import { Card } from '../../components/Card';
import { ResultMark } from '../../components/ResultMark';
import { RichText } from '../../components/RichText';
import { useShownChat } from '../chatContext';
import { CardKicker } from './CardKicker';
import { CardNote } from './CardNote';

import type { ExplainBackGradeView, ExplainBackPrompt, QuizReview, QuizReviewItem } from '../../../../convex/lib/types';
import type { ToolCardProps } from '../../types';

interface ReviewItemProps {
  reviewItem: QuizReviewItem;
  number: number;
}

const ReviewItem = ({ reviewItem, number }: ReviewItemProps) => {
  const colors = useColors();
  return (
    <View style={styles.marked}>
      <ResultMark isRight={reviewItem.isCorrect} />
      <View style={styles.words}>
        <RichText text={`${number}. ${reviewItem.question}`} />
        {!reviewItem.isCorrect && (
          <>
            <RichText size="small" color={colors.wrong} text={`You picked: ${reviewItem.pickedAnswer}`} />
            <RichText size="small" color={colors.right} text={`Right answer: ${reviewItem.correctAnswer}`} />
            <RichText size="small" color={colors.muted} text={reviewItem.explain} />
          </>
        )}
      </View>
    </View>
  );
};

export const QuizReviewCard = ({ output: review }: ToolCardProps<QuizReview>) => {
  const navigate = useNavigate();
  const { row } = useShownChat();
  if (!review) return null;
  const slug = row?.course?.kind === 'generated' ? row.courseId : null;
  return (
    <Card>
      <CardKicker text={`Quiz done, module ${review.moduleNumber}: ${review.correct} of ${review.total} right`} />
      <RichText text={review.summary} />
      {review.items.map((reviewItem, index) => (
        <ReviewItem key={reviewItem.questionId} reviewItem={reviewItem} number={index + 1} />
      ))}
      {review.reread.length > 0 && !!slug && (
        <AppButton
          label={`Reread module ${review.moduleNumber}`}
          onPress={() => navigate(`/g/${slug}/m/${review.moduleId}`)}
        />
      )}
    </Card>
  );
};

export const ExplainBackPromptCard = ({ output: prompt }: ToolCardProps<ExplainBackPrompt>) => {
  if (!prompt) return null;
  return (
    <Card>
      <CardKicker text={`Explain it back, module ${prompt.moduleNumber}`} />
      <RichText text={prompt.prompt} weight="medium" />
      <CardNote text="Write your answer in the box below, the way you would say it out loud." />
    </Card>
  );
};

export const ExplainBackGradeCard = ({ output: grade }: ToolCardProps<ExplainBackGradeView>) => {
  const colors = useColors();
  if (!grade) return <CardNote text="Marking" />;
  if (grade.status === 'problem') return <CardNote text={grade.message} />;
  const metCount = grade.points.filter((point) => point.isMet).length;
  return (
    <Card>
      <CardKicker text={`Explain-back marked, ${metCount} of ${grade.points.length} points`} />
      <AppText size="large" weight="strong" color={grade.isPass ? colors.right : colors.wrong}>
        {grade.isPass ? 'Solid' : 'Needs work'}
      </AppText>
      {grade.points.map((point) => (
        <View key={point.point} style={styles.marked}>
          <ResultMark isRight={point.isMet} />
          <RichText text={point.note} style={styles.words} />
        </View>
      ))}
      {!grade.isPass && <CardNote text="Reply with another answer to be marked again." />}
    </Card>
  );
};

const styles = StyleSheet.create({
  marked: { flexDirection: 'row', gap: 10 },
  words: { flex: 1, gap: 4 }
});
