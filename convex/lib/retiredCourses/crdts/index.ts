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
  checkIdRenames: {}
};
