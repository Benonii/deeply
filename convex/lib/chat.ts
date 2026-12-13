export const USER_MESSAGE_MAX_LENGTH = 4000;

export const CHAT_SIGNED_OUT_MESSAGE = 'Sign in to use the chat.';

export const CHAT_UNAVAILABLE_MESSAGE = 'The chat is unavailable right now. Try again in a minute.';

export function formatWait(retryAfterMs: number): string {
  const minutes = Math.max(1, Math.ceil(retryAfterMs / 60_000));
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'}`;
  const hours = Math.ceil(minutes / 60);
  return `${hours} hour${hours === 1 ? '' : 's'}`;
}

export function readTurnRateMessage(retryAfterMs: number): string {
  const seconds = Math.max(1, Math.ceil(retryAfterMs / 1000));
  return `That is a lot at once. Try again in ${seconds} second${seconds === 1 ? '' : 's'}.`;
}

export const CHAT_ID_HEADER = 'x-chat-id';

export const CHAT_MISSING_MESSAGE = 'That chat is not there. Start a new one from the home page.';

export const CHAT_MESSAGE_TOO_LONG_MESSAGE = `That message is too long. Keep it under ${USER_MESSAGE_MAX_LENGTH.toLocaleString('en-US')} characters.`;
