const isErrorObject = (candidate: unknown): candidate is Error =>
  candidate instanceof Error ||
  (typeof candidate === 'object' &&
    candidate !== null &&
    Object.prototype.toString.call(candidate) === '[object Error]');

export function formatLoggedValue(logged: unknown): string {
  if (typeof logged === 'string') return logged;
  if (typeof logged === 'bigint') return `${logged}n`;
  if (isErrorObject(logged)) return `${logged.name}: ${logged.message}`;
  try {
    return JSON.stringify(logged) ?? String(logged);
  } catch {
    return String(logged);
  }
}

export function formatLoggedValues(loggedValues: unknown[]): string {
  return `${loggedValues.map(formatLoggedValue).join(' ')}\n`;
}

export function readThrownLine(error: unknown): string {
  return isErrorObject(error) ? `${error.name}: ${error.message}` : `Uncaught ${formatLoggedValue(error)}`;
}

export function wrapJavaScriptSample(code: string): string {
  return `(async () => {\n${code}\n})()`;
}
