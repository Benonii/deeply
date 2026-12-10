const SIGNED_OUT_DRAFT_KEY = 'deeply-signed-out-draft';

export function saveSignedOutDraft(draftText: string) {
  const trimmedText = draftText.trim();
  if (trimmedText) sessionStorage.setItem(SIGNED_OUT_DRAFT_KEY, trimmedText);
}

export function takeSignedOutDraft(): string | null {
  const draftText = sessionStorage.getItem(SIGNED_OUT_DRAFT_KEY);
  sessionStorage.removeItem(SIGNED_OUT_DRAFT_KEY);
  return draftText;
}
