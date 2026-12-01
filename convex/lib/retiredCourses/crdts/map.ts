import type { ConceptMap } from '../../conceptMapSchema';

export const crdtsMap: ConceptMap = {
  schemaVersion: 2,
  goal: {
    text: 'Choose and design a sync approach for a collaborative app, knowing what CRDTs guarantee and where coordination is still needed.',
    conceptIds: ['hybrid-coordination']
  },
  concepts: [
    {
      id: 'replica-divergence',
      name: 'Replica divergence',
      definition: 'Copies of the same data drift apart when each accepts writes the others have not seen yet.',
      role: 'core',
      sourceIds: ['crdt-tech']
    },
    {
      id: 'availability-trade-off',
      name: 'Availability trade-off',
      definition:
        'During a partition a system keeps either every replica writable or every read linearizable, never both.',
      role: 'core',
      sourceIds: ['crdt-tech']
    },
    {
      id: 'strong-eventual-consistency',
      name: 'Strong eventual consistency',
      definition: 'Replicas that have delivered the same set of updates are in the same state, with no coordination.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'happens-before',
      name: 'Happens-before relation',
      definition:
        'The partial order where one event could have influenced another; events that neither precedes are concurrent.',
      role: 'core',
      sourceIds: ['lamport-clocks']
    },
    {
      id: 'logical-clock',
      name: 'Logical clock',
      definition: 'A counter attached to events so that causal order can be compared without trusting wall-clock time.',
      role: 'core',
      sourceIds: ['lamport-clocks']
    },
    {
      id: 'vector-clock',
      name: 'Vector clock',
      definition: 'A map from replica to counter that tells whether two events are ordered or concurrent.',
      role: 'core',
      sourceIds: ['lamport-clocks', 'crdt-study']
    },
    {
      id: 'join-semilattice',
      name: 'Join semilattice',
      definition: 'A set of states with a merge that is commutative, associative and idempotent, so states only grow.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'convergent-counter',
      name: 'Convergent counter',
      definition: 'A counter that keeps one entry per replica so that concurrent increments are never lost on merge.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'observed-remove-set',
      name: 'Observed-remove set',
      definition: 'A set where a remove only cancels the adds it has seen, so a concurrent add survives.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'commuting-operations',
      name: 'Commuting operations',
      definition: 'Operations that give the same result in any order, so replicas can apply them as they arrive.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'causal-delivery',
      name: 'Causal broadcast',
      definition: 'A delivery layer that holds back a message until every message it depends on has been applied.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'causal-stability',
      name: 'Causal stability',
      definition: 'An operation every replica has already delivered, so its metadata can be discarded.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'unique-position-ids',
      name: 'Unique position ids',
      definition:
        'Each inserted character gets a stable id, and positions are expressed relative to ids instead of indexes.',
      role: 'core',
      sourceIds: ['crdt-tech']
    },
    {
      id: 'interleaving-anomaly',
      name: 'Interleaving anomaly',
      definition: 'Concurrent runs of typing at one spot merge character by character into an unreadable mix.',
      role: 'core',
      sourceIds: ['crdt-tech']
    },
    {
      id: 'tombstone-collection',
      name: 'Tombstone collection',
      definition:
        'Deleted elements stay as markers until it is safe to drop them, which bounds how much history is kept.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'nested-document-merge',
      name: 'Nested document merge',
      definition: 'A document built from maps, lists, text and registers, each with its own merge rule.',
      role: 'core',
      sourceIds: ['automerge-docs']
    },
    {
      id: 'change-history',
      name: 'Change history',
      definition:
        'A library keeps every change with its causal dependencies, so any two replicas can sync by exchanging what the other lacks.',
      role: 'core',
      sourceIds: ['automerge-docs']
    },
    {
      id: 'state-vector-sync',
      name: 'State vector sync',
      definition:
        'A replica sends a summary of what it has seen, and the peer replies with exactly the missing updates.',
      role: 'core',
      sourceIds: ['yjs-docs']
    },
    {
      id: 'local-first-ideals',
      name: 'Local-first ideals',
      definition: 'The app reads and writes local data first, works offline, and syncs in the background.',
      role: 'core',
      sourceIds: ['local-first']
    },
    {
      id: 'sync-server-role',
      name: 'Sync server role',
      definition: 'A server that relays, stores and authorizes updates without being needed to apply them.',
      role: 'core',
      sourceIds: ['local-first']
    },
    {
      id: 'ephemeral-presence',
      name: 'Ephemeral presence',
      definition: 'Cursors and who-is-online data that expire on their own and never enter the document history.',
      role: 'core',
      sourceIds: ['yjs-docs']
    },
    {
      id: 'intent-preservation',
      name: 'Intent preservation',
      definition: 'A merge result that matches what each user meant, not only one that every replica agrees on.',
      role: 'core',
      sourceIds: ['crdt-tech']
    },
    {
      id: 'global-invariant',
      name: 'Global invariant',
      definition:
        'A rule over all replicas, such as uniqueness or a balance floor, that needs coordination to enforce.',
      role: 'core',
      sourceIds: ['crdt-study']
    },
    {
      id: 'hybrid-coordination',
      name: 'Hybrid coordination',
      definition:
        'Use CRDTs for collaborative state and a coordinating server for the few operations that need agreement.',
      role: 'core',
      sourceIds: ['local-first']
    }
  ],
  edges: [
    {
      from: 'replica-divergence',
      to: 'strong-eventual-consistency'
    },
    {
      from: 'availability-trade-off',
      to: 'strong-eventual-consistency'
    },
    {
      from: 'strong-eventual-consistency',
      to: 'happens-before'
    },
    {
      from: 'happens-before',
      to: 'logical-clock'
    },
    {
      from: 'logical-clock',
      to: 'vector-clock'
    },
    {
      from: 'vector-clock',
      to: 'join-semilattice'
    },
    {
      from: 'join-semilattice',
      to: 'convergent-counter'
    },
    {
      from: 'convergent-counter',
      to: 'observed-remove-set'
    },
    {
      from: 'observed-remove-set',
      to: 'commuting-operations'
    },
    {
      from: 'vector-clock',
      to: 'causal-delivery'
    },
    {
      from: 'commuting-operations',
      to: 'causal-delivery'
    },
    {
      from: 'causal-delivery',
      to: 'causal-stability'
    },
    {
      from: 'logical-clock',
      to: 'unique-position-ids'
    },
    {
      from: 'unique-position-ids',
      to: 'interleaving-anomaly'
    },
    {
      from: 'causal-stability',
      to: 'tombstone-collection'
    },
    {
      from: 'unique-position-ids',
      to: 'tombstone-collection'
    },
    {
      from: 'observed-remove-set',
      to: 'nested-document-merge'
    },
    {
      from: 'interleaving-anomaly',
      to: 'nested-document-merge'
    },
    {
      from: 'nested-document-merge',
      to: 'change-history'
    },
    {
      from: 'change-history',
      to: 'state-vector-sync'
    },
    {
      from: 'tombstone-collection',
      to: 'state-vector-sync'
    },
    {
      from: 'state-vector-sync',
      to: 'local-first-ideals'
    },
    {
      from: 'local-first-ideals',
      to: 'sync-server-role'
    },
    {
      from: 'sync-server-role',
      to: 'ephemeral-presence'
    },
    {
      from: 'ephemeral-presence',
      to: 'intent-preservation'
    },
    {
      from: 'sync-server-role',
      to: 'global-invariant'
    },
    {
      from: 'intent-preservation',
      to: 'hybrid-coordination'
    },
    {
      from: 'global-invariant',
      to: 'hybrid-coordination'
    }
  ],
  modules: [
    {
      id: 'why-sync',
      order: 1,
      conceptIds: ['replica-divergence', 'availability-trade-off', 'strong-eventual-consistency'],
      objective: {
        verb: 'compare',
        object: 'consistency models and sync strategies',
        context: 'when choosing how an app with offline copies resolves concurrent writes'
      }
    },
    {
      id: 'time-causality',
      order: 2,
      conceptIds: ['happens-before', 'logical-clock', 'vector-clock'],
      objective: {
        verb: 'compare',
        object: 'two events by their clocks',
        context: 'when replicas never share a trusted wall clock'
      }
    },
    {
      id: 'state-based',
      order: 3,
      conceptIds: ['join-semilattice', 'convergent-counter', 'observed-remove-set'],
      objective: {
        verb: 'design',
        object: 'a merge function for counters, registers and sets',
        context: 'when replicas exchange whole states'
      }
    },
    {
      id: 'op-based',
      order: 4,
      conceptIds: ['commuting-operations', 'causal-delivery', 'causal-stability'],
      objective: {
        verb: 'decide',
        object: 'whether an operation can be shipped on a given delivery layer',
        context: 'when replicas exchange operations instead of states'
      }
    },
    {
      id: 'sequences',
      order: 5,
      conceptIds: ['unique-position-ids', 'interleaving-anomaly', 'tombstone-collection'],
      objective: {
        verb: 'trace',
        object: 'how concurrent inserts and deletes in text are ordered',
        context: 'when several people type into the same paragraph'
      }
    },
    {
      id: 'documents',
      order: 6,
      conceptIds: ['nested-document-merge', 'change-history', 'state-vector-sync'],
      objective: {
        verb: 'predict',
        object: 'what a JSON document library returns after concurrent edits',
        context: 'when choosing between Automerge, Yjs and newer libraries'
      }
    },
    {
      id: 'local-first',
      order: 7,
      conceptIds: ['local-first-ideals', 'sync-server-role', 'ephemeral-presence'],
      objective: {
        verb: 'sketch',
        object: 'the storage, sync server and permission layers of an app',
        context: 'when building a local-first product'
      }
    },
    {
      id: 'patterns',
      order: 8,
      conceptIds: ['intent-preservation', 'global-invariant', 'hybrid-coordination'],
      objective: {
        verb: 'choose',
        object: 'where an app needs coordination and where CRDTs suffice',
        context: 'when shipping collaborative features to real users'
      }
    }
  ],
  sources: [
    {
      id: 'crdt-study',
      url: 'https://inria.hal.science/inria-00555588',
      title: 'A comprehensive study of Convergent and Commutative Replicated Data Types',
      tier: 1,
      claims: []
    },
    {
      id: 'lamport-clocks',
      url: 'https://lamport.azurewebsites.net/pubs/time-clocks.pdf',
      title: 'Time, Clocks, and the Ordering of Events in a Distributed System',
      tier: 1,
      claims: []
    },
    {
      id: 'crdt-tech',
      url: 'https://crdt.tech/',
      title: 'Conflict-free Replicated Data Types (crdt.tech)',
      tier: 2,
      claims: []
    },
    {
      id: 'local-first',
      url: 'https://www.inkandswitch.com/local-first/',
      title: 'Local-first software: you own your data, in spite of the cloud',
      tier: 2,
      claims: []
    },
    {
      id: 'automerge-docs',
      url: 'https://automerge.org/docs/hello/',
      title: 'Automerge documentation',
      tier: 1,
      claims: []
    },
    {
      id: 'yjs-docs',
      url: 'https://docs.yjs.dev/',
      title: 'Yjs documentation',
      tier: 1,
      claims: []
    }
  ]
};
