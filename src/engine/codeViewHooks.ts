import { useState } from 'react';

import { rememberCodeView, useRememberedCodeView } from './codeViewChoice';
import { chooseCodeView, listCodeViews } from './codeViews';

import type { CodeLogic } from '../../convex/lib/courseSchema';
import type { CodeStepPick, CodeView } from '../types';

export function useCodeViews(course: string, logic: CodeLogic | undefined) {
  const views = listCodeViews(logic);
  const rememberedView = useRememberedCodeView(course);
  const [localView, setLocalView] = useState<CodeView | null>(null);
  const [stepPick, setStepPick] = useState<CodeStepPick>({ step: null, shouldScroll: false });
  const view = localView ?? chooseCodeView({ views, rememberedView, logic });
  const chooseView = (nextView: CodeView) => {
    setLocalView(null);
    rememberCodeView(course, nextView);
  };
  const pickStep = (step: number | null, shouldScroll = true) => setStepPick({ step, shouldScroll });
  const showStepCode = (step: number) => {
    setLocalView('code');
    pickStep(step);
  };
  return { views, view, chooseView, stepPick, pickStep, showStepCode };
}
