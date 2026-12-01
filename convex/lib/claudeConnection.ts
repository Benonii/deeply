import type { Doc } from '../_generated/dataModel';

export interface ClaudeConnectionEvidence {
  hasAppConsent: boolean;
  agentKeys: Pick<Doc<'agentKeys'>, 'lastUsedAt'>[];
  requests: Pick<Doc<'courseRequests'>, 'origin' | 'stepsDone' | 'isServerBuilt'>[];
}

export function hasConnectedClaude({ hasAppConsent, agentKeys, requests }: ClaudeConnectionEvidence): boolean {
  if (hasAppConsent) return true;
  if (agentKeys.some((key) => key.lastUsedAt !== undefined)) return true;
  return requests.some(
    (request) => request.origin === 'claude' || (request.stepsDone.length > 0 && request.isServerBuilt !== true)
  );
}
