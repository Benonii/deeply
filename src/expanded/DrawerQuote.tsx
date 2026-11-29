import { useEffect } from 'react';
import { useAui, useAuiState } from '@assistant-ui/react';

import { focusChatComposer } from '../chat/paneDom';

import type { ChatQuote } from '../types';

interface DrawerQuoteProps {
  quote: ChatQuote | null;
  onTaken: () => void;
}

export const DrawerQuote = ({ quote, onTaken }: DrawerQuoteProps) => {
  const aui = useAui();
  const isThreadReady = useAuiState((state) => !state.thread.isLoading);
  useEffect(() => {
    if (!quote || !isThreadReady) return;
    aui.thread().composer().setQuote(quote);
    onTaken();
    requestAnimationFrame(focusChatComposer);
  }, [aui, quote, isThreadReady, onTaken]);
  return null;
};
