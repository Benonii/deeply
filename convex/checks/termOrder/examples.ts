import { passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';
import type { GlossaryTerm, ModulePack } from '../../lib/courseSchema';

const [slowOnPurpose, ...laterSections] = passwordsToKeysModule.sections;

function prependToFirstParagraph(sentence: string): ModulePack {
  const [firstParagraph, ...otherBlocks] = slowOnPurpose.blocks;
  if (firstParagraph.type !== 'p') return passwordsToKeysModule;
  return {
    ...passwordsToKeysModule,
    sections: [
      { ...slowOnPurpose, blocks: [{ ...firstParagraph, text: `${sentence} ${firstParagraph.text}` }, ...otherBlocks] },
      ...laterSections
    ]
  };
}

function prependKeyTerms(term: string, def: string): ModulePack {
  return {
    ...passwordsToKeysModule,
    sections: [
      { ...slowOnPurpose, blocks: [{ type: 'keyterms', terms: [{ term, def }] }, ...slowOnPurpose.blocks] },
      ...laterSections
    ]
  };
}

function redefine(termId: string, definition: string): ModulePack {
  return {
    ...passwordsToKeysModule,
    glossary: (passwordsToKeysModule.glossary ?? []).map((term) =>
      term.id === termId ? { ...term, definition } : term
    )
  };
}

export const hmacTaughtEarlier: GlossaryTerm = {
  id: 'hmac',
  term: 'HMAC',
  definition: 'A keyed hash that proves who wrote a message.',
  taughtIn: 'encryption-primitives'
};

export const termOrderExamples = {
  passing: passwordsToKeysModule,
  bareAbbreviation: prependToFirstParagraph('Every login check runs HMAC over the stored value.'),
  abbreviationExplainedInPlace: prependToFirstParagraph(
    'Every login check runs HMAC (a keyed hash that proves who wrote a message) over the stored value.'
  ),
  termUsedBeforeItsMark: prependToFirstParagraph('Every stored password needs its own salt.'),
  popoverLeansOnUntaughtAbbreviation: redefine('hkdf', 'A fast key derivation function built on HMAC.'),
  numberInText: prependToFirstParagraph('Run the hash 2 times and compare.'),
  allCapsRoleName: prependToFirstParagraph('Only an ADMIN can read the stored hashes.'),
  keyTermNamesLaterTerm: prependKeyTerms(
    'pepper',
    'A secret added to every password, unlike a salt, which is stored beside it.'
  ),
  popoverLeansOnLaterTerm: redefine('pbkdf2', 'A slow key derivation function that mixes in a salt and repeats a hash.')
};
