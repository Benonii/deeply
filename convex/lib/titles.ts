export const COURSE_TITLE_MAX_LENGTH = 40;

export const MODULE_TITLE_MAX_LENGTH = 48;

export const CHAT_NAME_MAX_LENGTH = 40;

export const NO_TOPIC_ANSWER = 'NONE';

const LONGEST_KEPT_NAME = 60;

const BRAND_SUFFIX = /,\s*Deeply\s*$/i;

const WRAPPING_MARKS = /^[\s"'“”‘’`*#]+|[\s"'“”‘’`*.]+$/g;

const LIST_AFTER_COLON = /:\s*[^,]+,|:\s*\S+(?:\s+\S+)?\s+and\s/i;

export function findTitleProblem(title: string, maximumLength: number): string | null {
  const trimmed = title.trim();
  if (trimmed.length > maximumLength)
    return `"${trimmed}" is ${trimmed.length} characters; keep it to ${maximumLength} or fewer`;
  if (LIST_AFTER_COLON.test(trimmed))
    return `"${trimmed}" lists subtopics after a colon; name one idea and move the list into the summary`;
  return null;
}

export const SHORT_TITLE_RULE = `Titles name one idea in plain words: a course title is at most ${COURSE_TITLE_MAX_LENGTH} characters and a module title at most ${MODULE_TITLE_MAX_LENGTH}. No colon followed by a list of subtopics; the summary carries the list. Write "Locking an API key", not "Locking one API key: AEAD, nonces and public keys".`;

export function readCourseChatTitle(meta: unknown): string | null {
  if (typeof meta !== 'object' || meta === null || !('title' in meta) || typeof meta.title !== 'string') return null;
  return meta.title.replace(BRAND_SUFFIX, '').trim() || null;
}

export function readWrittenTitle(written: string): string | null {
  const [firstLine = ''] = written.trim().split('\n');
  const title = firstLine.replace(WRAPPING_MARKS, '');
  if (!title || title.toUpperCase() === NO_TOPIC_ANSWER) return null;
  return title.length > LONGEST_KEPT_NAME ? null : title;
}
