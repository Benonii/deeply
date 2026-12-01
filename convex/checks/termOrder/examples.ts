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
  popoverLeansOnLaterTerm: redefine('pbkdf2', 'A slow key derivation function that mixes in a salt and repeats a hash.')
};
