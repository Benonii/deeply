import { useState } from 'react';
import { useAuiState } from '@assistant-ui/react';

import { dismissExplainBack } from './turnStore';

import type { ExplainBackPrompt } from '../../convex/lib/types';
import type { LastMessageView } from '../types';

const PROMPT_TOOL_NAME = 'explain_back';

function readOpenPrompt(message: LastMessageView | undefined): ExplainBackPrompt | null {
  if (message?.role !== 'assistant') return null;
  const part = message.content.find(
    (candidate) => candidate.type === 'tool-call' && candidate.toolName === PROMPT_TOOL_NAME
  );
  return (part?.result as ExplainBackPrompt | undefined) ?? null;
}

export function useExplainBackAnswer() {
  const prompt = useAuiState((state) => readOpenPrompt(state.thread.messages.at(-1) as LastMessageView | undefined));
  const [dismissedSubject, setDismissedSubject] = useState<string | null>(null);
  const activePrompt = prompt && prompt.subjectId !== dismissedSubject ? prompt : null;
  const dismiss = () => {
    const subjectId = prompt?.subjectId ?? null;
    dismissExplainBack(subjectId);
    setDismissedSubject(subjectId);
  };
  return { prompt: activePrompt, dismiss };
}
