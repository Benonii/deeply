import type { ConceptMap } from '../../conceptMapSchema';

export const convexMap: ConceptMap = {
  schemaVersion: 2,
  goal: {
    text: 'Build and review a Convex backend that stays correct under concurrent writes and live subscriptions.',
    conceptIds: ['public-function-hardening', 'counter-sharding', 'staged-migration']
  },
  concepts: [
    {
      id: 'reactive-query',
      name: 'Reactive query',
      definition: 'A query whose result the backend keeps current by re-running it whenever the data it read changes.',
      role: 'core',
      sourceIds: ['how-convex-works']
    },
    {
      id: 'read-set-tracking',
      name: 'Read set tracking',
      definition:
        'The backend records the exact index ranges each function read, which drives both conflicts and invalidation.',
      role: 'core',
      sourceIds: ['how-convex-works']
    },
    {
      id: 'generated-api',
      name: 'Generated API',
      definition: 'Code generation turns the files in the convex folder into a typed api object the client calls.',
      role: 'core',
      sourceIds: ['convex-functions']
    },
    {
      id: 'function-kinds',
      name: 'Function kinds',
      definition: 'Queries read, mutations read and write in one transaction, and actions may call the outside world.',
      role: 'core',
      sourceIds: ['convex-functions']
    },
    {
      id: 'deterministic-execution',
      name: 'Deterministic execution',
      definition:
        'Queries and mutations must return the same result for the same inputs and data, so they can be cached and retried.',
      role: 'core',
      sourceIds: ['convex-functions']
    },
    {
      id: 'side-effect-boundary',
      name: 'Side-effect boundary',
      definition: 'Only actions reach the network, and they touch the database only through queries and mutations.',
      role: 'core',
      sourceIds: ['convex-functions']
    },
    {
      id: 'document-tables',
      name: 'Document tables',
      definition: 'Tables of JSON-like documents with system fields, optional schema validation and references by id.',
      role: 'core',
      sourceIds: ['convex-database']
    },
    {
      id: 'index-range',
      name: 'Index range scan',
      definition: 'A withIndex query reads one contiguous range of a sorted index, which is also its read set.',
      role: 'core',
      sourceIds: ['convex-indexes']
    },
    {
      id: 'cursor-pagination',
      name: 'Cursor pagination',
      definition: 'Pages are index ranges between cursors, and each page stays reactive on its own.',
      role: 'core',
      sourceIds: ['convex-database']
    },
    {
      id: 'multi-version-snapshot',
      name: 'Multi-version snapshot',
      definition: 'Every write creates a new version at a commit timestamp, and a reader sees one consistent snapshot.',
      role: 'core',
      sourceIds: ['how-convex-works']
    },
    {
      id: 'optimistic-concurrency',
      name: 'Commit-time conflict check',
      definition:
        'A mutation runs without locks, and the committer rejects it and retries if anything it read changed.',
      role: 'core',
      sourceIds: ['how-convex-works']
    },
    {
      id: 'write-contention',
      name: 'Write contention',
      definition: 'Many mutations reading or writing the same documents conflict and retry, which limits throughput.',
      role: 'core',
      sourceIds: ['how-convex-works']
    },
    {
      id: 'query-subscription',
      name: 'Query subscription',
      definition: 'The client keeps a set of live queries on one WebSocket, and the server pushes new results.',
      role: 'core',
      sourceIds: ['convex-realtime']
    },
    {
      id: 'consistent-transition',
      name: 'Consistent transition',
      definition:
        'The server sends every changed result for one timestamp together, so the screen never mixes two moments.',
      role: 'core',
      sourceIds: ['convex-realtime']
    },
    {
      id: 'local-prediction',
      name: 'Local prediction',
      definition:
        'The client applies a guessed result of a pending mutation, then drops it when the server result arrives.',
      role: 'core',
      sourceIds: ['convex-realtime']
    },
    {
      id: 'isolate-runtime',
      name: 'Isolate runtime',
      definition: 'Functions run inside V8 isolates next to the database instead of in a separate Node.js server.',
      role: 'core',
      sourceIds: ['convex-backend']
    },
    {
      id: 'log-structured-storage',
      name: 'Log-structured storage',
      definition: 'Documents and index entries are appended as timestamped versions to a log on top of a SQL store.',
      role: 'core',
      sourceIds: ['convex-backend']
    },
    {
      id: 'push-pipeline',
      name: 'Push pipeline',
      definition: 'The command line bundles functions, generates types, and pushes schema and code to a deployment.',
      role: 'core',
      sourceIds: ['convex-backend']
    },
    {
      id: 'durable-scheduling',
      name: 'Durable scheduling',
      definition: 'Scheduled functions are rows written in the same transaction as the mutation that scheduled them.',
      role: 'core',
      sourceIds: ['convex-scheduling']
    },
    {
      id: 'verified-identity',
      name: 'Verified identity',
      definition: 'A JSON Web Token checked on the connection tells every function who the caller is.',
      role: 'core',
      sourceIds: ['convex-functions']
    },
    {
      id: 'sandboxed-components',
      name: 'Sandboxed components',
      definition: "Reusable backend packages with their own tables and functions, isolated from the app's data.",
      role: 'core',
      sourceIds: ['convex-production']
    },
    {
      id: 'public-function-hardening',
      name: 'Public function hardening',
      definition:
        'Every public function validates its arguments and checks who is calling, because the client can call it directly.',
      role: 'core',
      sourceIds: ['convex-production']
    },
    {
      id: 'counter-sharding',
      name: 'Counter sharding',
      definition: 'Spreading a hot value over several documents so concurrent writers stop conflicting.',
      role: 'core',
      sourceIds: ['how-convex-works']
    },
    {
      id: 'staged-migration',
      name: 'Staged migration',
      definition: 'Change a schema in steps: widen it, backfill the data, then narrow it.',
      role: 'core',
      sourceIds: ['convex-production']
    }
  ],
  edges: [
    {
      from: 'reactive-query',
      to: 'read-set-tracking'
    },
    {
      from: 'generated-api',
      to: 'function-kinds'
    },
    {
      from: 'read-set-tracking',
      to: 'deterministic-execution'
    },
    {
      from: 'function-kinds',
      to: 'deterministic-execution'
    },
    {
      from: 'function-kinds',
      to: 'side-effect-boundary'
    },
    {
      from: 'deterministic-execution',
      to: 'document-tables'
    },
    {
      from: 'document-tables',
      to: 'index-range'
    },
    {
      from: 'read-set-tracking',
      to: 'index-range'
    },
    {
      from: 'index-range',
      to: 'cursor-pagination'
    },
    {
      from: 'index-range',
      to: 'multi-version-snapshot'
    },
    {
      from: 'multi-version-snapshot',
      to: 'optimistic-concurrency'
    },
    {
      from: 'optimistic-concurrency',
      to: 'write-contention'
    },
    {
      from: 'reactive-query',
      to: 'query-subscription'
    },
    {
      from: 'multi-version-snapshot',
      to: 'consistent-transition'
    },
    {
      from: 'query-subscription',
      to: 'consistent-transition'
    },
    {
      from: 'consistent-transition',
      to: 'local-prediction'
    },
    {
      from: 'side-effect-boundary',
      to: 'isolate-runtime'
    },
    {
      from: 'optimistic-concurrency',
      to: 'log-structured-storage'
    },
    {
      from: 'generated-api',
      to: 'push-pipeline'
    },
    {
      from: 'side-effect-boundary',
      to: 'durable-scheduling'
    },
    {
      from: 'query-subscription',
      to: 'verified-identity'
    },
    {
      from: 'isolate-runtime',
      to: 'sandboxed-components'
    },
    {
      from: 'verified-identity',
      to: 'public-function-hardening'
    },
    {
      from: 'write-contention',
      to: 'counter-sharding'
    },
    {
      from: 'push-pipeline',
      to: 'staged-migration'
    },
    {
      from: 'cursor-pagination',
      to: 'staged-migration'
    },
    {
      from: 'local-prediction',
      to: 'public-function-hardening'
    },
    {
      from: 'log-structured-storage',
      to: 'staged-migration'
    },
    {
      from: 'durable-scheduling',
      to: 'public-function-hardening'
    },
    {
      from: 'sandboxed-components',
      to: 'counter-sharding'
    }
  ],
  modules: [
    {
      id: 'mental-model',
      order: 1,
      conceptIds: ['reactive-query', 'read-set-tracking', 'generated-api'],
      objective: {
        verb: 'explain',
        object: 'how a write reaches every screen that shows it',
        context: 'when comparing Convex to a REST backend'
      }
    },
    {
      id: 'functions',
      order: 2,
      conceptIds: ['function-kinds', 'deterministic-execution', 'side-effect-boundary'],
      objective: {
        verb: 'choose',
        object: 'between a query, a mutation and an action for a task',
        context: 'when writing backend functions'
      }
    },
    {
      id: 'database',
      order: 3,
      conceptIds: ['document-tables', 'index-range', 'cursor-pagination'],
      objective: {
        verb: 'design',
        object: 'a schema and the indexes a query needs',
        context: 'when a table grows past a few thousand documents'
      }
    },
    {
      id: 'transactions',
      order: 4,
      conceptIds: ['multi-version-snapshot', 'optimistic-concurrency', 'write-contention'],
      objective: {
        verb: 'predict',
        object: 'whether two concurrent mutations conflict',
        context: 'when several users write at once'
      }
    },
    {
      id: 'sync-engine',
      order: 5,
      conceptIds: ['query-subscription', 'consistent-transition', 'local-prediction'],
      objective: {
        verb: 'trace',
        object: 'how a committed write updates every subscribed client',
        context: 'when debugging what a screen shows'
      }
    },
    {
      id: 'backend-internals',
      order: 6,
      conceptIds: ['isolate-runtime', 'log-structured-storage', 'push-pipeline'],
      objective: {
        verb: 'describe',
        object: 'what the backend does for one mutation, from socket to disk',
        context: 'when self-hosting or reading the source'
      }
    },
    {
      id: 'platform-features',
      order: 7,
      conceptIds: ['durable-scheduling', 'verified-identity', 'sandboxed-components'],
      objective: {
        verb: 'pick',
        object: 'the built-in feature that fits a requirement',
        context: 'when adding jobs, files, auth or search'
      }
    },
    {
      id: 'patterns',
      order: 8,
      conceptIds: ['public-function-hardening', 'counter-sharding', 'staged-migration'],
      objective: {
        verb: 'review',
        object: 'a backend for security, contention and schema changes',
        context: 'before shipping to production'
      }
    }
  ],
  sources: [
    {
      id: 'how-convex-works',
      url: 'https://stack.convex.dev/how-convex-works',
      title: 'How Convex Works',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-functions',
      url: 'https://docs.convex.dev/functions',
      title: 'Convex docs: Functions',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-database',
      url: 'https://docs.convex.dev/database',
      title: 'Convex docs: Database',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-indexes',
      url: 'https://docs.convex.dev/database/reading-data/indexes/',
      title: 'Convex docs: Indexes',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-realtime',
      url: 'https://docs.convex.dev/realtime',
      title: 'Convex docs: Realtime',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-backend',
      url: 'https://github.com/get-convex/convex-backend',
      title: 'convex-backend source',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-scheduling',
      url: 'https://docs.convex.dev/scheduling',
      title: 'Convex docs: Scheduling',
      tier: 1,
      claims: []
    },
    {
      id: 'convex-production',
      url: 'https://docs.convex.dev/production',
      title: 'Convex docs: Production',
      tier: 1,
      claims: []
    }
  ]
};
