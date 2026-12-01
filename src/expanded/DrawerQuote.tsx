import { useEffect } from 'react';
import { useAui, useAuiState } from '@assistant-ui/react';

import { addQuoteToComposer } from '../chat/chatQuotes';
import { focusChatComposer } from '../chat/paneDom';

import type { ChatQuoteData } from '../../convex/lib/types';

interface DrawerQuoteProps {
  quote: ChatQuoteData | null;
  onTaken: () => void;
}

export const DrawerQuote = ({ quote, onTaken }: DrawerQuoteProps) => {
  const aui = useAui();
  const isThreadReady = useAuiState((state) => !state.thread.isLoading);
  useEffect(() => {
    if (!quote || !isThreadReady) return;
    void addQuoteToComposer(aui.thread().composer(), quote);
    onTaken();
    requestAnimationFrame(focusChatComposer);
  }, [aui, quote, isThreadReady, onTaken]);
  return null;
};
