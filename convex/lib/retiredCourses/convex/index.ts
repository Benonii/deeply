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
    'check:mental-model/1ie4k4c': 'check:mental-model/feature-map/2',
    'check:mental-model/mpc3en': 'check:mental-model/dev-loop/2',
    'check:mental-model/9vjsoq': 'check:mental-model/anatomy/1',
    'check:mental-model/1knlu23': 'check:mental-model/anatomy/2',
    'check:functions/1xvjj5i': 'check:functions/determinism/4',
    'check:functions/jgksp8': 'check:functions/actions/4',
    'check:functions/1tf05uv': 'check:functions/composition/3',
    'check:functions/1ppxsou': 'check:functions/limits/2',
    'check:database/1r2dryg': 'check:database/indexes/5',
    'check:database/1czwzef': 'check:database/query-api/2',
    'check:database/1al0vup': 'check:database/writes/1',
    'check:database/16d6pcj': 'check:database/ops/2',
    'check:transactions/1fpko9z': 'check:transactions/read-sets/4',
    'check:transactions/1g3hsfh': 'check:transactions/serializable/3',
    'check:transactions/1k2z463': 'check:transactions/impossible/3',
    'check:transactions/1rg6w6': 'check:transactions/hot/5',
    'check:transactions/i0aviy': 'check:transactions/queries-actions/4',
    'check:sync-engine/1wdtjt1': 'check:sync-engine/protocol/4',
    'check:sync-engine/n37upn': 'check:sync-engine/invalidation/3',
    'check:sync-engine/1f1xape': 'check:sync-engine/ryw/3',
    'check:sync-engine/1gzlewo': 'check:sync-engine/optimistic/4',
    'check:sync-engine/1444vxb': 'check:sync-engine/hooks/2',
    'check:sync-engine/nahq58': 'check:sync-engine/why-no-cache/3',
    'check:backend-internals/15b9sj': 'check:backend-internals/runtime/3',
    'check:backend-internals/19pe7ww': 'check:backend-internals/storage/5',
    'check:backend-internals/1pj4sdl': 'check:backend-internals/deploy/1',
    'check:backend-internals/1xja08j': 'check:backend-internals/search/2',
    'check:backend-internals/nxal71': 'check:backend-internals/self-host/2',
    'check:platform-features/s432fw': 'check:platform-features/pf-crons/3',
    'check:platform-features/ty3qyj': 'check:platform-features/pf-vector/4',
    'check:platform-features/1dsyl4p': 'check:platform-features/pf-files/6',
    'check:platform-features/xm6zjl': 'check:platform-features/pf-auth/6',
    'check:platform-features/17xq0a': 'check:platform-features/pf-components/5',
    'check:patterns/12z6gej': 'check:patterns/pt-actions/5',
    'check:patterns/pd5zg1': 'check:patterns/pt-contention/5',
    'check:patterns/htubmf': 'check:patterns/pt-perf/3',
    'check:patterns/soyxqh': 'check:patterns/pt-migrations/3',
    'check:patterns/1s0bxpc': 'check:patterns/pt-actions/6'
  }
};
