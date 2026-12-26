export const PLAIN_PROSE_RULE =
  'Write plain, direct prose in short sentences, so a newcomer to the topic can follow every one. No filler, no hype, no rhetorical questions, no emoji.';

export const JARGON_RULE =
  'Anything that is not common English is jargon: terms of art, ordinary words with a narrower meaning in this topic, abbreviations, and names of libraries, protocols and file formats. Every jargon word gets a definition the reader can tap or hover.';

export const TAUGHT_BEFORE_USE_RULE =
  'Teach or define every term before its first use, never after. The first time a term appears in the lesson it carries its mark, and an abbreviation such as HMAC never appears bare before its glossary entry is marked. A glossary definition is the popover the reader opens at that point, so it uses only words the reader already knows there; when it needs a term not yet taught, it explains that term in a few plain words inside the same definition, for example "HMAC (a keyed hash that proves who wrote a message)".';

export const QUIZ_PLACEMENT_RULE =
  'Quick checks go inline. Put each check block right after the paragraphs that teach what it tests, so the reader answers it while the idea is fresh, and never ask about something taught after it. Never group the checks in a closing section such as Check yourself: the module quiz comes at the end by itself, with its own questions. An explain-back may close the module.';

export const QUIZ_LIST_RULE =
  'The module quiz asks its own questions, kept in the quiz list and never in a section. Each one asks something no quick check of the course asks, with a different answer. A new question about a situation the reader already met in a quick check is fine. The same question with new words, names or numbers is a repeat, and code refuses it.';

export const QUIZ_TRANSFER_RULE =
  'Quiz questions test transfer, not recall of the page. Give every question its own new scenario: different names, numbers, code and setting from every example in the lesson, testing the same idea. Never reuse a function, value, snippet or story the lesson used.';

export const EXPLAIN_BACK_RULE =
  'Keep an explain-back prompt short, one or two sentences. Grade only what it asks: every rubric point must be something a full answer to that prompt would include, and no point may need an idea the prompt does not ask about. The learner never sees the rubric, so the prompt alone must make clear what a complete answer covers.';
