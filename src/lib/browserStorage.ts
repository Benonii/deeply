const visitValues = new Map<string, string>();

export function readBrowserValue(key: string): string | null {
  try {
    const stored = window.localStorage.getItem(key);
    if (stored !== null) return stored;
  } catch {}
  return visitValues.get(key) ?? null;
}

export function saveBrowserValue(key: string, text: string) {
  try {
    window.localStorage.setItem(key, text);
    visitValues.delete(key);
  } catch {
    visitValues.set(key, text);
  }
}

export function removeBrowserValue(key: string) {
  visitValues.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {}
}
