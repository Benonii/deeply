import { useConvexAuth } from 'convex/react';
import { navigateTo } from '@farm.js/core/client';

import { openSignIn } from '../account';
import { savePendingQuestion } from './pendingQuestion';
import { saveSignedOutDraft } from './signedOutDraft';

const SIGN_IN_REASON = 'Sign in to ask Deeply.';

export function useAskInNewChat(onAskHere?: (question: string) => void) {
  const { isAuthenticated } = useConvexAuth();
  return (question: string) => {
    if (!isAuthenticated) {
      saveSignedOutDraft(question);
      openSignIn(SIGN_IN_REASON);
      return;
    }
    if (onAskHere) {
      onAskHere(question);
      return;
    }
    savePendingQuestion(question);
    navigateTo('/');
  };
}
