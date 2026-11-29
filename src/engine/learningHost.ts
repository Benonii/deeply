import { createContext, useContext } from 'react';

import type { LearningHost } from '../types';

export const LearningHostContext = createContext<LearningHost | null>(null);

export function useLearningHost(): LearningHost | null {
  return useContext(LearningHostContext);
}
