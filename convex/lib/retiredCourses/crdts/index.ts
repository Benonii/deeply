import { crdtsBrand } from './brand';
import { crdtsChallenges } from './challenges';
import { crdtsMap } from './map';
import { whySyncModule } from './modules/whySync';
import { timeCausalityModule } from './modules/timeCausality';
import { stateBasedModule } from './modules/stateBased';
import { opBasedModule } from './modules/opBased';
import { sequencesModule } from './modules/sequences';
import { documentsModule } from './modules/documents';
import { localFirstModule } from './modules/localFirst';
import { patternsModule } from './modules/patterns';

import type { RetiredCourse } from '../../types';

export const crdtsCourse: RetiredCourse = {
  id: 'crdts',
  topic: 'CRDTs and local-first sync',
  pack: {
    id: 'crdts',
    title: 'CRDTs, Deeply',
    tagline: 'How replicas that never coordinate still end up agreeing.',
    summary:
      'Conflict-free replicated data types and local-first sync from first principles: causality and logical clocks, state- and op-based CRDTs, text algorithms like RGA, YATA and Fugue, how Automerge and Yjs work inside, local-first architecture, and the invariants CRDTs cannot protect.',
    kind: 'concept',
    schemaVersion: 2,
    brand: crdtsBrand,
    challenges: crdtsChallenges,
    modules: [
      whySyncModule,
      timeCausalityModule,
      stateBasedModule,
      opBasedModule,
      sequencesModule,
      documentsModule,
      localFirstModule,
      patternsModule
    ]
  },
  map: crdtsMap,
  checkIdRenames: {
    'check:why-sync/check-yourself/0': 'check:why-sync/models/3',
    'check:why-sync/check-yourself/1': 'check:why-sync/strategies/2',
    'check:why-sync/check-yourself/2': 'check:why-sync/naive/3',
    'check:why-sync/check-yourself/3': 'check:why-sync/server-vs-p2p/2',
    'check:time-causality/check-yourself/0': 'check:time-causality/happens-before/4',
    'check:time-causality/check-yourself/1': 'check:time-causality/vector/4',
    'check:time-causality/check-yourself/2': 'check:time-causality/hlc/3',
    'check:time-causality/check-yourself/3': 'check:time-causality/recap/1',
    'check:state-based/check-yourself/0': 'check:state-based/lattice/5',
    'check:state-based/check-yourself/1': 'check:state-based/registers/4',
    'check:state-based/check-yourself/2': 'check:state-based/orset/3',
    'check:state-based/check-yourself/3': 'check:state-based/delta/3',
    'check:op-based/check-yourself/0': 'check:op-based/counter/2',
    'check:op-based/check-yourself/1': 'check:op-based/causal-broadcast/3',
    'check:op-based/check-yourself/2': 'check:op-based/pure/3',
    'check:op-based/check-yourself/3': 'check:op-based/equivalence/3',
    'check:sequences/check-yourself/0': 'check:sequences/rga/3',
    'check:sequences/check-yourself/1': 'check:sequences/interleaving/4',
    'check:sequences/check-yourself/2': 'check:sequences/gc/3',
    'check:sequences/check-yourself/3': 'check:sequences/gc/4',
    'check:documents/check-yourself/0': 'check:documents/automerge/6',
    'check:documents/check-yourself/1': 'check:documents/yjs/4',
    'check:documents/check-yourself/2': 'check:documents/loro-dt/4',
    'check:documents/check-yourself/3': 'check:documents/choosing/2',
    'check:local-first/check-yourself/0': 'check:local-first/protocols/3',
    'check:local-first/check-yourself/1': 'check:local-first/presence/2',
    'check:local-first/check-yourself/2': 'check:local-first/permissions/3',
    'check:local-first/check-yourself/3': 'check:local-first/storage-migration/3',
    'check:patterns/check-yourself/0': 'check:patterns/intent/3',
    'check:patterns/check-yourself/1': 'check:patterns/invariants/3',
    'check:patterns/check-yourself/2': 'check:patterns/ot-server/4',
    'check:patterns/check-yourself/3': 'check:patterns/testing/2',
    'check:patterns/check-yourself/4': 'check:patterns/pitfalls/1'
  }
};
