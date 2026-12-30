import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { listAttemptedQuestions } from '../../../convex/lib/quiz';
import { usePaneQuiz } from '../../chat/paneQuizHooks';
import { readNextModule, readResultChoices } from '../../chat/paneQuizResult';
import { readChatPath } from '../../lib/routes';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { PageNotice } from '../components/PageNotice';
import { QuizDone } from './QuizDone';
import { QuizQuestionView } from './QuizQuestionView';

import type { ModulePack } from '../../../convex/lib/courseSchema';
import type { QuizResult } from '../../../convex/lib/types';
import type { ShellCourse } from '../../platform/model';

interface QuizFormProps {
  chatId: string;
  course: ShellCourse;
  pack: ModulePack;
  latestResult: QuizResult | null;
}

const ignoreSent = () => {};

export const QuizForm = ({ chatId, course, pack, latestResult }: QuizFormProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const quiz = usePaneQuiz({ chatId, courseId: course.id, pack, latestResult, onSent: ignoreSent });
  const { questions, index, submitState, shownResult } = quiz;
  const question = questions[index];
  const savedScore = shownResult && { ...shownResult, choices: readResultChoices(shownResult.answers) };
  const doneScore = submitState.kind === 'sent' ? submitState : savedScore;
  if (doneScore)
    return (
      <QuizDone
        questions={listAttemptedQuestions(pack, doneScore.choices)}
        choices={doneScore.choices}
        correct={doneScore.correct}
        total={doneScore.total}
        nextModule={readNextModule(course.modules, pack.id)}
        onOpenModule={(moduleId) => navigate(`${course.base}/m/${moduleId}`)}
        onOpenChat={() => navigate(readChatPath(chatId))}
        onRetake={quiz.restart}
      />
    );
  if (!question) return <PageNotice title="This module has no quiz" />;
  const choice = quiz.choices[question.id];
  const isLast = index === questions.length - 1;
  const isSending = submitState.kind === 'sending';
  return (
    <View style={styles.form}>
      <AppText size="small" color={colors.muted}>
        Module {pack.n}, question {index + 1} of {questions.length}
      </AppText>
      <QuizQuestionView question={question} choice={choice} onPick={(picked) => quiz.pick(question.id, picked)} />
      <View style={styles.actions}>
        <AppButton label="Previous" isDisabled={index === 0} onPress={() => quiz.goTo(index - 1)} />
        {isLast ? (
          <AppButton
            isPrimary
            label={isSending ? 'Sending' : 'Submit answers'}
            isDisabled={!quiz.isComplete || isSending}
            onPress={() => void quiz.submit()}
          />
        ) : (
          <AppButton isPrimary label="Next" isDisabled={choice === undefined} onPress={() => quiz.goTo(index + 1)} />
        )}
      </View>
      {isLast && !quiz.isComplete && (
        <AppText size="small" color={colors.muted}>
          Answer every question to submit.
        </AppText>
      )}
      {submitState.kind === 'refused' && (
        <AppText accessibilityRole="alert" size="small" color={colors.wrong}>
          {submitState.message}
        </AppText>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  form: { gap: 16 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingTop: 8 }
});
