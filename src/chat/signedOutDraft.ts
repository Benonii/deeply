const SIGNED_OUT_DRAFT_KEY = 'deeply-signed-out-draft';

export function saveSignedOutDraft(draftText: string) {
  const trimmedText = draftText.trim();
  if (!trimmedText) return;
  try {
    sessionStorage.setItem(SIGNED_OUT_DRAFT_KEY, trimmedText);
  } catch {}
}

export function takeSignedOutDraft(): string | null {
  try {
    const draftText = sessionStorage.getItem(SIGNED_OUT_DRAFT_KEY);
    sessionStorage.removeItem(SIGNED_OUT_DRAFT_KEY);
    return draftText;
  } catch {
    return null;
  }
}
