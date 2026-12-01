import { derivedKeysCheck, passwordsToKeysModule } from '../../lib/fixtures/secretStorageModules';
import type { Block, ModulePack, Section } from '../../lib/courseSchema';

const [slowOnPurpose, oneSecretManyKeys] = passwordsToKeysModule.sections;

const isTeaching = (block: Block) => block.type !== 'check' && block.type !== 'explainback';

const withoutChecks = (section: Section): Section => ({ ...section, blocks: section.blocks.filter(isTeaching) });

export const quizPlacementExamples = {
  passing: passwordsToKeysModule,
  checksBunchedAtEnd: {
    ...passwordsToKeysModule,
    sections: [
      withoutChecks(slowOnPurpose),
      withoutChecks(oneSecretManyKeys),
      {
        id: 'check-yourself',
        title: 'Check yourself',
        blocks: passwordsToKeysModule.sections.flatMap((section) =>
          section.blocks.filter((block) => !isTeaching(block))
        )
      }
    ]
  } satisfies ModulePack,
  checksAtEndOfLastSection: {
    ...passwordsToKeysModule,
    sections: [
      withoutChecks(slowOnPurpose),
      {
        ...oneSecretManyKeys,
        blocks: [
          ...oneSecretManyKeys.blocks.filter(isTeaching),
          ...passwordsToKeysModule.sections.flatMap((section) => section.blocks.filter((block) => !isTeaching(block)))
        ]
      }
    ]
  } satisfies ModulePack,
  checkBeforeItsContent: {
    ...passwordsToKeysModule,
    sections: [
      { ...slowOnPurpose, blocks: [...slowOnPurpose.blocks, derivedKeysCheck] },
      { ...oneSecretManyKeys, blocks: oneSecretManyKeys.blocks.filter((block) => block !== derivedKeysCheck) }
    ]
  } satisfies ModulePack,
  oneCheckAtEnd: {
    ...passwordsToKeysModule,
    sections: [withoutChecks(slowOnPurpose), oneSecretManyKeys]
  } satisfies ModulePack,
  withoutChecks: {
    ...passwordsToKeysModule,
    sections: [withoutChecks(slowOnPurpose), withoutChecks(oneSecretManyKeys)]
  } satisfies ModulePack
};
