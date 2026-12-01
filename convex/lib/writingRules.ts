export const PLAIN_PROSE_RULE =
  'Write plain, direct prose in short sentences, so a newcomer to the topic can follow every one. No filler, no hype, no rhetorical questions, no emoji.';

export const JARGON_RULE =
  'Anything that is not common English is jargon: terms of art, ordinary words with a narrower meaning in this topic, abbreviations, and names of libraries, protocols and file formats. Every jargon word gets a definition the reader can tap or hover.';

export const TAUGHT_BEFORE_USE_RULE =
  'Teach or define every term before its first use, never after. The first time a term appears in the lesson it carries its mark, and an abbreviation such as HMAC never appears bare before its glossary entry is marked. A glossary definition is the popover the reader opens at that point, so it uses only words the reader already knows there; when it needs a term not yet taught, it explains that term in a few plain words inside the same definition, for example "HMAC (a keyed hash that proves who wrote a message)".';

export const QUIZ_PLACEMENT_RULE =
  'The quiz comes after everything it tests. Put every check block together at the end of the module’s last section, after all teaching; only an explain-back may follow them. The reader answers each check where it sits, and the module quiz asks the same questions, so a check block earlier in the module asks about content the reader has not reached.';

export const QUIZ_TRANSFER_RULE =
  'Quiz questions test transfer, not recall of the page. Give every question its own new scenario: different names, numbers, code and setting from every example in the lesson, testing the same idea. Never reuse a function, value, snippet or story the lesson used.';
