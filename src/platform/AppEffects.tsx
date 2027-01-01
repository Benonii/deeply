import { useEffect } from 'react';
import { anyApi } from 'convex/server';
import { usePathname } from '@farm.js/core/navigation';
import { requestSignIn } from '../account/host';
import { registerSimplifier, type SimplifyResult } from '../engine/simplify';
import { trackPageView } from '../lib/analytics';
import { installSelectionScope } from '../lib/selectionScope';
import { redirectLegacyHashURL } from './legacyRedirect';
import { useConvexClient } from './convexClient';
import { usePhoneAppShell } from './phoneAppHooks';

function useReveal(dependency: unknown) {
  useEffect(() => {
    const hiddenElements = document.querySelectorAll('.reveal:not(.in)');
    if (!('IntersectionObserver' in window)) {
      hiddenElements.forEach((hiddenElement) => hiddenElement.classList.add('in'));
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            observer.unobserve(entry.target);
          }
        });
      },
      { rootMargin: '0px 0px -8% 0px' }
    );
    hiddenElements.forEach((hiddenElement) => observer.observe(hiddenElement));
    const mutationObserver = new MutationObserver(() =>
      document.querySelectorAll('.reveal:not(.in)').forEach((revealElement) => observer.observe(revealElement))
    );
    mutationObserver.observe(document.body, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      mutationObserver.disconnect();
    };
  }, [dependency]);
}

export function AppEffects() {
  const route = usePathname();
  const client = useConvexClient();
  useReveal(route);
  usePhoneAppShell();
  useEffect(() => redirectLegacyHashURL(), []);
  useEffect(() => installSelectionScope(), []);
  useEffect(() => trackPageView(route), [route]);
  useEffect(() => {
    registerSimplifier(
      client ? (request) => client.action(anyApi.simplify.simplify, request) as Promise<SimplifyResult> : null,
      { onAuth: () => requestSignIn({ reason: 'Sign in to simplify explanations.' }) }
    );
  }, [client]);
  return null;
}
