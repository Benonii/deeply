import { passwordHashingCheck, passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';
import type { Block, ModulePack, Section } from '../../lib/courseSchema';

const [slowOnPurpose, oneSecretManyKeys] = passwordsToKeysModule.sections;

function askInstead(question: string, lessonBlocks: Block[] = []): Section {
  return {
    ...slowOnPurpose,
    blocks: [
      ...slowOnPurpose.blocks.filter((block) => block !== passwordHashingCheck),
      ...lessonBlocks,
      { ...passwordHashingCheck, q: question } as Block
    ]
  };
}

const nightlyRestart: Block = {
  type: 'p',
  text: 'Say your service restarts every night and builds each nonce from an in-memory counter that starts at 0. After each restart it hands out the same nonces it used the night before.'
};

const stretchFunction: Block = {
  type: 'code',
  title: 'A helper the lesson writes',
  lang: 'python',
  code: "import hashlib\ndef stretch(password, salt):\n    return hashlib.pbkdf2_hmac('sha256', password, salt, 600_000)"
};

export const quizTransferExamples = {
  passing: passwordsToKeysModule,
  repeatsLessonStory: {
    ...passwordsToKeysModule,
    sections: [
      askInstead(
        'Your service restarts every night and builds nonces from an in-memory counter starting at 0. Which statement describes the risk?',
        [nightlyRestart]
      ),
      oneSecretManyKeys
    ]
  } satisfies ModulePack,
  repeatsLessonCode: {
    ...passwordsToKeysModule,
    sections: [
      askInstead("How many bytes does hashlib.pbkdf2_hmac('sha256', password, random_salt, 600_000) return?"),
      oneSecretManyKeys
    ]
  } satisfies ModulePack,
  callsLessonFunction: {
    ...passwordsToKeysModule,
    sections: [
      askInstead("What does stretch(b'hunter2', b'pepper') return when called twice?", [stretchFunction]),
      oneSecretManyKeys
    ]
  } satisfies ModulePack,
  callsLibraryFunction: {
    ...passwordsToKeysModule,
    sections: [
      askInstead('A billing service calls os.urandom(4) for each invoice salt. Why is that too short?'),
      oneSecretManyKeys
    ]
  } satisfies ModulePack
};
