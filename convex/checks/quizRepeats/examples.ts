import { iteratorProtocolModule } from '../../lib/fixtures/pythonGeneratorsModules';
import { passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';

import type { ModulePack, ModuleQuizQuestion } from '../../lib/courseSchema';

const newHashingQuestion: ModuleQuizQuestion = {
  id: 'cracking-rig',
  sectionId: 'slow-on-purpose',
  q: 'A cracking rig tests ten billion candidates per second against one leaked row. Which change slows the rig down most?',
  options: ['Repeating the hash many times', 'Printing the hash in uppercase', 'Keeping rows in random order'],
  answer: 0,
  explain: 'Every repeat multiplies the price of a single candidate.',
  conceptId: 'password-hashing'
};

const newDerivationQuestion: ModuleQuizQuestion = {
  id: 'two-labels',
  sectionId: 'one-secret-many-keys',
  q: 'A backup tool derives an archive key and a checksum key, and both come out equal. What did the author forget?',
  options: ['A separate label per purpose', 'A longer archive', 'A second password prompt'],
  answer: 0,
  explain: 'Equal inputs and equal labels always derive equal keys.',
  conceptId: 'key-derivation'
};

const repeatedHashingQuestion: ModuleQuizQuestion = {
  id: 'leaked-table',
  sectionId: 'slow-on-purpose',
  q: 'A sign-up service stores sha256(email + password) for every customer, and a table of three million rows leaks. Why are those passwords quick to recover?',
  options: ['sha256 output is short', 'Each guess costs almost nothing', 'The email is a good salt'],
  answer: 1,
  explain: 'A fast hash lets an attacker test guesses at full speed.',
  conceptId: 'password-hashing'
};

const withQuiz = (pack: ModulePack, quiz: ModuleQuizQuestion[]): ModulePack => ({ ...pack, quiz });

export const quizRepeatsExamples = {
  newHashingQuestion,
  repeatedHashingQuestion,
  noQuizList: passwordsToKeysModule,
  passing: withQuiz(passwordsToKeysModule, [newHashingQuestion, newDerivationQuestion]),
  repeatsOwnCheck: withQuiz(passwordsToKeysModule, [
    newHashingQuestion,
    newDerivationQuestion,
    repeatedHashingQuestion
  ]),
  cannotLoseRepeat: withQuiz(passwordsToKeysModule, [newHashingQuestion, repeatedHashingQuestion]),
  otherModuleQuiz: withQuiz(iteratorProtocolModule, [
    { ...repeatedHashingQuestion, sectionId: iteratorProtocolModule.sections[0].id }
  ])
};
