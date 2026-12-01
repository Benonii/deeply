import { derivedKeysCheck, passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';
import type { ModulePack, Section } from '../../lib/courseSchema';

const [slowOnPurpose, oneSecretManyKeys, checkYourself] = passwordsToKeysModule.sections;

const withoutDerivedKeysCheck: Section = {
  ...checkYourself,
  blocks: checkYourself.blocks.filter((block) => block !== derivedKeysCheck)
};

export const quizPlacementExamples = {
  passing: passwordsToKeysModule,
  quizBeforeContent: {
    ...passwordsToKeysModule,
    sections: [
      { ...slowOnPurpose, blocks: [...slowOnPurpose.blocks, derivedKeysCheck] },
      oneSecretManyKeys,
      withoutDerivedKeysCheck
    ]
  } satisfies ModulePack,
  withoutSectionConcepts: {
    ...passwordsToKeysModule,
    sections: passwordsToKeysModule.sections.map(({ conceptIds: _conceptIds, ...section }) => section)
  } satisfies ModulePack,
  withoutChecks: {
    ...passwordsToKeysModule,
    sections: [slowOnPurpose, oneSecretManyKeys]
  } satisfies ModulePack
};
