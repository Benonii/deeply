import { convexBrand } from './brand';
import { convexChallenges } from './challenges';
import { convexMap } from './map';
import { convexCodeReferences } from './codeReferences';
import { mentalModelModule } from './modules/mentalModel';
import { functionsModule } from './modules/functions';
import { databaseModule } from './modules/database';
import { transactionsModule } from './modules/transactions';
import { syncEngineModule } from './modules/syncEngine';
import { backendInternalsModule } from './modules/backendInternals';
import { platformFeaturesModule } from './modules/platformFeatures';
import { patternsModule } from './modules/patterns';

import type { RetiredCourse } from '../../types';

export const convexCourse: RetiredCourse = {
  id: 'convex',
  topic: 'How Convex works',
  pack: {
    id: 'convex',
    title: 'Convex, Deeply',
    tagline: 'How Convex actually works.',
    summary:
      'From the transaction log to the WebSocket. The database, the function runtime, optimistic concurrency, the subscription engine and the sync protocol, built up from first principles.',
    kind: 'repo',
    schemaVersion: 2,
    brand: convexBrand,
    challenges: convexChallenges,
    codeRefs: convexCodeReferences,
    modules: [
      mentalModelModule,
      functionsModule,
      databaseModule,
      transactionsModule,
      syncEngineModule,
      backendInternalsModule,
      platformFeaturesModule,
      patternsModule
    ]
  },
  map: convexMap,
  checkIdRenames: {
    'check:mental-model/1ie4k4c': 'check:mental-model/check-yourself/0',
    'check:mental-model/mpc3en': 'check:mental-model/check-yourself/1',
    'check:mental-model/9vjsoq': 'check:mental-model/check-yourself/2',
    'check:mental-model/1knlu23': 'check:mental-model/check-yourself/3',
    'check:functions/1xvjj5i': 'check:functions/check-yourself/0',
    'check:functions/jgksp8': 'check:functions/check-yourself/1',
    'check:functions/1tf05uv': 'check:functions/check-yourself/2',
    'check:functions/1ppxsou': 'check:functions/check-yourself/3',
    'check:database/1r2dryg': 'check:database/check-yourself/0',
    'check:database/1czwzef': 'check:database/check-yourself/1',
    'check:database/1al0vup': 'check:database/check-yourself/2',
    'check:database/16d6pcj': 'check:database/check-yourself/3',
    'check:transactions/1fpko9z': 'check:transactions/check-yourself/0',
    'check:transactions/1g3hsfh': 'check:transactions/check-yourself/1',
    'check:transactions/1k2z463': 'check:transactions/check-yourself/2',
    'check:transactions/1rg6w6': 'check:transactions/check-yourself/3',
    'check:transactions/i0aviy': 'check:transactions/check-yourself/4',
    'check:sync-engine/1wdtjt1': 'check:sync-engine/check-yourself/0',
    'check:sync-engine/n37upn': 'check:sync-engine/check-yourself/1',
    'check:sync-engine/1f1xape': 'check:sync-engine/check-yourself/2',
    'check:sync-engine/1gzlewo': 'check:sync-engine/check-yourself/3',
    'check:sync-engine/1444vxb': 'check:sync-engine/check-yourself/4',
    'check:sync-engine/nahq58': 'check:sync-engine/check-yourself/5',
    'check:backend-internals/15b9sj': 'check:backend-internals/check-yourself/0',
    'check:backend-internals/19pe7ww': 'check:backend-internals/check-yourself/1',
    'check:backend-internals/1pj4sdl': 'check:backend-internals/check-yourself/2',
    'check:backend-internals/1xja08j': 'check:backend-internals/check-yourself/3',
    'check:backend-internals/nxal71': 'check:backend-internals/check-yourself/4',
    'check:platform-features/s432fw': 'check:platform-features/check-yourself/0',
    'check:platform-features/ty3qyj': 'check:platform-features/check-yourself/1',
    'check:platform-features/1dsyl4p': 'check:platform-features/check-yourself/2',
    'check:platform-features/xm6zjl': 'check:platform-features/check-yourself/3',
    'check:platform-features/17xq0a': 'check:platform-features/check-yourself/4',
    'check:patterns/12z6gej': 'check:patterns/check-yourself/0',
    'check:patterns/pd5zg1': 'check:patterns/check-yourself/1',
    'check:patterns/htubmf': 'check:patterns/check-yourself/2',
    'check:patterns/soyxqh': 'check:patterns/check-yourself/3',
    'check:patterns/1s0bxpc': 'check:patterns/check-yourself/4'
  }
};
