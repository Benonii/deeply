export const COURSE_TITLE_MAX_LENGTH = 40;

export const MODULE_TITLE_MAX_LENGTH = 48;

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
