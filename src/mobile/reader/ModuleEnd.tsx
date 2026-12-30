import { ArrowRight, Check } from 'lucide-react-native';
import { StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { listModuleQuestions } from '../../../convex/lib/quiz';
import { readNextModule } from '../../chat/paneQuizResult';
import { useProgress } from '../../engine/progress';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { useCourseChatId, useLatestQuizResult } from '../courseHooks';

import type { ModulePack } from '../../../convex/lib/courseSchema';
import type { ShellCourse, ShellModule } from '../../platform/model';

interface ModuleEndProps {
  course: ShellCourse;
  courseModule: ShellModule;
  pack: ModulePack;
  slug: string;
}

export const ModuleEnd = ({ course, courseModule, pack, slug }: ModuleEndProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const { progress, markModule } = useProgress(course.id);
  const quizResult = useLatestQuizResult(useCourseChatId(slug), courseModule.id);
  const hasQuiz = listModuleQuestions(pack).length > 0;
  const nextModule = readNextModule(course.modules, courseModule.id);
  const isDone = progress.done[courseModule.id] === true;
  const modulePath = `${course.base}/m/${courseModule.id}`;
  return (
    <View style={[styles.end, { borderTopColor: colors.line }]}>
      {quizResult && (
        <AppText size="small" color={colors.muted}>
          Your last quiz here: {quizResult.correct} of {quizResult.total} right
        </AppText>
      )}
      {hasQuiz && <AppButton isPrimary label="Take the quiz" onPress={() => navigate(`${modulePath}/quiz`)} />}
      <AppButton
        label={isDone ? 'Done' : 'Mark as done'}
        icon={isDone ? Check : undefined}
        onPress={() => markModule(courseModule.id, !isDone)}
      />
      {nextModule && (
        <AppButton
          label={`Next: ${nextModule.title}`}
          icon={ArrowRight}
          onPress={() => navigate(`${course.base}/m/${nextModule.id}`, { replace: true })}
        />
      )}
    </View>
  );
};

const styles = StyleSheet.create({ end: { gap: 12, marginTop: 24, paddingTop: 20, borderTopWidth: 1 } });
