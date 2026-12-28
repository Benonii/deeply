import { ArrowRight, MessageCircle } from 'lucide-react-native';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useNavigate } from '@farm.js/native';

import { formatCourseLength } from '../../chat/courseLength';
import { useProgress } from '../../engine/progress';
import { useColors } from '../colors';
import { AppButton } from '../components/AppButton';
import { AppText } from '../components/AppText';
import { useCourseChatOpener } from '../courseHooks';
import { PAGE_PADDING } from '../sizes';
import { ModuleRow } from './ModuleRow';

import type { ShellCourse } from '../../platform/model';

interface CourseOverviewProps {
  course: ShellCourse;
  slug: string;
}

export const CourseOverview = ({ course, slug }: CourseOverviewProps) => {
  const colors = useColors();
  const navigate = useNavigate();
  const { progress } = useProgress(course.id);
  const { openChat } = useCourseChatOpener(course, slug, null);
  const { modules, isBrief } = course;
  const readyModules = modules.filter((courseModule) => courseModule.status === 'ready');
  const nextModule = readyModules.find((courseModule) => !progress.done[courseModule.id]) ?? readyModules[0];
  const totalMinutes = modules.reduce((sum, courseModule) => sum + courseModule.minutes, 0);
  const verb = Object.keys(progress.done).length > 0 ? 'Continue' : 'Start';
  const openModule = (moduleId: string) => navigate(`${course.base}/m/${moduleId}`);
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
      <AppText size="small" color={colors.muted}>
        {isBrief ? 'Brief' : `${modules.length} ${modules.length === 1 ? 'module' : 'modules'}`},{' '}
        {formatCourseLength(totalMinutes)}
      </AppText>
      <AppText accessibilityRole="header" size="heading" weight="strong">
        {course.title}
      </AppText>
      {course.tagline !== '' && <AppText color={colors.inkSoft}>{course.tagline}</AppText>}
      {course.summary !== '' && (
        <AppText size="small" color={colors.muted}>
          {course.summary}
        </AppText>
      )}
      <View style={styles.actions}>
        {nextModule && (
          <AppButton
            isPrimary
            label={isBrief ? 'Read the brief' : `${verb}: ${nextModule.title}`}
            icon={ArrowRight}
            onPress={() => openModule(nextModule.id)}
          />
        )}
        <AppButton label="Open the chat" icon={MessageCircle} onPress={() => void openChat()} />
      </View>
      {!isBrief && (
        <View style={[styles.modules, { borderTopColor: colors.line }]}>
          {modules.map((courseModule) => (
            <ModuleRow
              key={courseModule.id}
              courseModule={courseModule}
              isDone={progress.done[courseModule.id] === true}
              onOpen={openModule}
            />
          ))}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  content: { gap: 10, paddingHorizontal: PAGE_PADDING, paddingTop: 12, paddingBottom: 40 },
  actions: { gap: 10, paddingTop: 10 },
  modules: { marginTop: 16, borderTopWidth: 1 }
});
