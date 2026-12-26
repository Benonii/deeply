import { createContext, useCallback, useContext, useMemo } from 'react';
import { useAction, useMutation, useQuery } from 'convex/react';
import { anyApi } from 'convex/server';

import { buildTermIndex, listCourseConcepts } from './lessonIndex';
import { showToast } from './toast';

import type { ModulePack } from '../../convex/lib/courseSchema';
import type { ConceptActivityRow, CourseLearningState, MasteryRow } from '../../convex/lib/types';
import type { QuickCheckAnswerRow } from '../../convex/lib/types';
import type { GradeResult } from '../../convex/player/types';
import type { LessonActivity, LessonState, ParentCourseLinks, QuickCheckChoice } from '../types';

interface LessonModule {
  id: string;
  n: number;
  title: string;
  pack?: ModulePack;
}

interface LessonStateInput {
  courseId: string;
  basePath: string;
  moduleId: string;
  modules: LessonModule[];
  deviceId: string;
  parentCourse?: ParentCourseLinks | null;
}

export const NO_LESSON: LessonState = {
  courseId: '',
  basePath: '',
  moduleId: '',
  terms: new Map(),
  concepts: [],
  masteryByConcept: new Map(),
  activityBySubject: new Map(),
  quickCheckAnswers: new Map(),
  pageQuotes: {},
  recordActivity: () => {},
  saveQuickCheckAnswer: () => {},
  submitExplainBack: async () => ({ status: 'unsupported' })
};

export const LessonContext = createContext<LessonState>(NO_LESSON);

export function useLesson() {
  return useContext(LessonContext);
}

export function useLessonState(input: LessonStateInput): LessonState {
  const { courseId, basePath, moduleId, modules, deviceId } = input;
  const terms = buildTermIndex(modules, input.parentCourse ?? null);
  const concepts = listCourseConcepts(modules);
  const pageQuotes = modules.find((courseModule) => courseModule.id === moduleId)?.pack?.pageQuotes ?? {};
  const learning = useQuery(anyApi.mastery.listCourse, concepts.length ? { courseId, deviceId } : 'skip') as
    | CourseLearningState
    | undefined;
  const quickCheckRows = useQuery(anyApi.quickChecks.listCourse, courseId ? { courseId } : 'skip') as
    | QuickCheckAnswerRow[]
    | undefined;
  const record = useMutation(anyApi.mastery.record);
  const saveQuickCheck = useMutation(anyApi.quickChecks.save);
  const grade = useAction(anyApi.player.explainBack.grade);
  const saved = useMemo(
    () => ({
      masteryByConcept: new Map((learning?.concepts ?? []).map((row: MasteryRow) => [row.conceptId, row])),
      activityBySubject: new Map((learning?.activity ?? []).map((row: ConceptActivityRow) => [row.subjectId, row]))
    }),
    [learning]
  );
  const quickCheckAnswers = useMemo(
    () => new Map((quickCheckRows ?? []).map((row) => [row.checkId, row])),
    [quickCheckRows]
  );
  const recordActivity = useCallback(
    (activity: LessonActivity) => {
      record({ courseId, moduleId, deviceId, ...activity }).catch(() =>
        showToast("Couldn't save that. Check your connection.")
      );
    },
    [record, courseId, moduleId, deviceId]
  );
  const saveQuickCheckAnswer = useCallback(
    (answer: QuickCheckChoice) => {
      saveQuickCheck({ courseId, moduleId, ...answer }).catch(() =>
        showToast("Couldn't save that answer. Check your connection.")
      );
    },
    [saveQuickCheck, courseId, moduleId]
  );
  const submitExplainBack = useCallback(
    async (activity: LessonActivity): Promise<GradeResult> => {
      try {
        await record({ courseId, moduleId, deviceId, ...activity });
      } catch {
        return { status: 'error', message: "Couldn't save that. Check your connection." };
      }
      try {
        return (await grade({ courseId, subjectId: activity.subjectId, deviceId })) as GradeResult;
      } catch {
        return { status: 'error', message: "Couldn't reach the marker. Try again." };
      }
    },
    [record, grade, courseId, moduleId, deviceId]
  );
  return {
    courseId,
    basePath,
    moduleId,
    terms,
    concepts,
    ...saved,
    quickCheckAnswers,
    pageQuotes,
    recordActivity,
    saveQuickCheckAnswer,
    submitExplainBack
  };
}
