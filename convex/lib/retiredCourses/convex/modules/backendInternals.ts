import type { ModulePack } from '../../../courseSchema';

export const backendInternalsModule: ModulePack = {
  id: 'backend-internals',
  n: 6,
  title: 'Inside the Backend',
  kicker: 'Rust, V8 isolates and a log-structured store',
  minutes: 40,
  summary:
    'The open-source Rust backend: function runner, committer, persistence layout, system tables, deploy pipeline, search, components and self-hosting.',
  sections: [
    {
      id: 'oss',
      title: "It's open source, and it's Rust",
      blocks: [
        {
          type: 'p',
          text: 'The Convex backend lives at `github.com/get-convex/convex-backend`. It is a large Rust workspace (dozens of crates) plus the TypeScript runtime pieces (the `convex` npm package, the runtime for UDFs (user-defined functions) that runs inside V8, the dashboard). The same code powers Convex Cloud and self-hosted deployments; the cloud adds multi-tenant orchestration, Node action infrastructure, backups and so on.'
        },
        {
          type: 'p',
          text: 'A **deployment** (e.g. `happy-otter-123`) is, approximately, one backend process with its own database, function code, file storage, scheduler and search indexes. Dev, prod and preview deployments are fully separate databases.'
        },
        {
          type: 'list',
          items: [
            '**Front door**: clients connect over HTTPS and WebSocket to an axum-based server.',
            '**Sync and application layers**: one sync worker per connection; the application layer dispatches each call to a runtime.',
            '**Function runners**: V8 isolates (through rusty_v8) run queries, mutations, default-runtime actions and HTTP actions; a Node.js executor runs `"use node"` actions (Lambda functions on AWS, the Amazon cloud, for Convex Cloud; a local process when self-hosted).',
            '**Database layer**: the transaction and snapshot manager, the committer, the in-memory write log, the subscription manager, index and table metadata, with text and vector search indexes alongside.',
            '**Persistence**: SQLite by default when self-hosted, or Postgres or MySQL; the cloud uses a managed SQL store. Files go to object storage (S3 or local disk).',
            '**Background workers**: the scheduler and cron jobs run as internal workers that read system tables.'
          ]
        },
        {
          type: 'keyterms',
          terms: [
            {
              term: 'Deployment',
              def: 'One isolated backend instance: its own database, code, files, env vars. Dev/prod/preview are separate deployments.'
            },
            {
              term: 'UDF',
              def: '"User-defined function": internal name for your queries/mutations/actions.'
            },
            {
              term: 'Isolate',
              def: 'A V8 sandbox with its own heap. Cheap to create compared to a process/container; Convex runs your JS inside them.'
            },
            {
              term: 'Persistence',
              def: 'The pluggable durable store under the database layer. Convex uses it like a log + key-value store, not as a relational database.'
            },
            {
              term: 'Write log',
              def: 'In-memory record of recent commits used for OCC validation and subscription invalidation.'
            },
            {
              term: 'System tables',
              def: 'Tables prefixed with _ (e.g. _scheduled_functions, _storage) managed by Convex but queryable via context.db.system.'
            }
          ]
        }
      ]
    },
    {
      id: 'runtime',
      title: 'The function runtime: V8 isolates, not Node',
      blocks: [
        {
          type: 'p',
          text: 'Queries, mutations, HTTP actions and default actions run in the **Convex JS runtime**: V8 embedded in Rust via `rusty_v8`. Your bundled modules are loaded into an isolate; the runtime exposes a small set of “syscalls” back into Rust — `context.db.get`, index scans, inserts, `context.auth`, scheduler, storage — via async ops. There is no Node `fs`, no `process`, no native modules.'
        },
        {
          type: 'list',
          items: [
            '**Why isolates?** Startup in milliseconds (not seconds), strong memory isolation per request, tight control over determinism (patched `Math.random`, frozen `Date`), and the ability to block `fetch` in queries/mutations.',
            '**Every database call crosses into Rust.** That’s where read sets are recorded and where limits (documents scanned, bytes read) are enforced.',
            '**Web-standard APIs** (`fetch` in actions, `TextEncoder`, `crypto.subtle`, `URL`, `Blob`, streams) are available in the default runtime.',
            '**Node runtime:** a file starting with `"use node"` can only define actions; those run on a Node.js executor (AWS Lambda in the cloud; a local Node process when self-hosting). Node actions have slower cold starts and can’t share a file with queries/mutations.'
          ]
        },
        {
          type: 'code',
          title: 'convex/ai.ts — Node runtime action',
          lang: 'ts',
          code: '"use node";\nimport { action } from "./_generated/server";\nimport { internal } from "./_generated/api";\nimport OpenAI from "openai"; // npm packages that need Node built-ins\n\nexport const summarize = action({\n  args: { documentId: v.id("docs") },\n  handler: async (context, { documentId }) => {\n    const stored = await context.runQuery(internal.docs.get, { documentId });\n    const completion = await new OpenAI().chat.completions.create({ /* ... */ });\n    await context.runMutation(internal.docs.saveSummary, { documentId, summary: completion.choices[0].message.content! });\n  },\n});'
        }
      ]
    },
    {
      id: 'mutation-life',
      title: 'Life of a mutation through the backend',
      blocks: [
        {
          type: 'flow',
          title: 'From useMutation() to durable commit',
          height: 430,
          nodes: [
            {
              id: 'ws',
              label: 'WebSocket front',
              sub: 'Mutation req',
              x: 20,
              y: 40,
              tone: 'yellow',
              code: ['sync.wsHandler', 'local_backend.router', 'sync.worker']
            },
            {
              id: 'app',
              label: 'Application layer',
              sub: 'auth · routing',
              x: 260,
              y: 40,
              tone: 'yellow',
              code: ['sync.mutation', 'application.mutation', 'application.idempotency']
            },
            {
              id: 'iso',
              label: 'V8 isolate',
              sub: 'your handler',
              x: 500,
              y: 40,
              tone: 'purple',
              code: ['isolate.v8', 'isolate.client', 'isolate.determinism', 'isolate.environment']
            },
            {
              id: 'tx',
              label: 'Transaction',
              sub: 'snapshot @ begin_ts',
              x: 760,
              y: 40,
              w: 200,
              tone: 'purple',
              code: ['db.transaction', 'db.readSet', 'db.writes']
            },
            {
              id: 'com',
              label: 'Committer',
              sub: 'validate + order',
              x: 760,
              y: 260,
              w: 200,
              tone: 'red',
              code: ['db.committer', 'db.occ', 'db.commitConflict', 'db.nextCommitTs']
            },
            {
              id: 'per',
              label: 'Persistence',
              sub: 'docs + index rows',
              x: 500,
              y: 260,
              tone: 'red',
              code: ['persistence.trait', 'persistence.documentLog', 'persistence.sqlite', 'persistence.postgres']
            },
            {
              id: 'sub',
              label: 'Write log / subs',
              sub: 'invalidate',
              x: 260,
              y: 260,
              tone: 'red',
              code: ['db.writeLog', 'db.subscriptions', 'db.subscriptionMatch']
            }
          ],
          edges: [
            {
              id: 'ws-app',
              from: 'ws',
              to: 'app',
              label: 'decode',
              code: ['sync.wsHandler', 'client.protocol']
            },
            {
              id: 'app-iso',
              from: 'app',
              to: 'iso',
              label: 'run UDF',
              code: ['runner.functionRunner', 'server.registration']
            },
            {
              id: 'iso-tx',
              from: 'iso',
              to: 'tx',
              label: 'db syscalls',
              code: ['isolate.syscalls', 'server.syscall', 'server.dbWriter']
            },
            {
              id: 'tx-com',
              from: 'tx',
              to: 'com',
              label: 'read+write sets',
              code: ['db.transaction', 'db.committer']
            },
            {
              id: 'com-per',
              from: 'com',
              to: 'per',
              label: 'write @ commit_ts',
              code: ['persistence.sqliteWrite', 'persistence.documentLog', 'db.timestamp']
            },
            {
              id: 'per-sub',
              from: 'per',
              to: 'sub',
              label: 'publish',
              code: ['db.publish', 'db.writeLog']
            },
            {
              id: 'sub-ws',
              from: 'sub',
              to: 'ws',
              label: 'Response + Transitions',
              code: ['sync.transition', 'sync.mutation']
            }
          ],
          steps: [
            {
              title: 'Request arrives',
              text: "A Mutation message lands on the WebSocket (or POST /api/mutation over HTTP). The session's auth identity was established earlier via Authenticate; the JWT was validated against your auth.config providers.",
              nodes: ['ws', 'app'],
              edges: ['ws-app']
            },
            {
              title: 'Validate args & dispatch',
              text: 'The application layer resolves the function path (e.g. "messages:send") in the currently pushed modules, checks it is public (or internal-only callers), validates args against the declared validators, then hands it to the function runner.',
              nodes: ['app', 'iso'],
              edges: ['app-iso']
            },
            {
              title: 'Run in an isolate',
              text: 'An isolate with your bundled module runs the handler. The transaction is opened at begin_ts (a recent committed timestamp). Every context.db call is an async op into Rust.',
              nodes: ['iso', 'tx'],
              edges: ['iso-tx']
            },
            {
              title: 'Reads and writes accumulate',
              text: "Reads go through index range scans at begin_ts and are recorded in the read set. Writes are validated against the schema and buffered in the transaction's write set; later reads in the same function see them.",
              nodes: ['tx']
            },
            {
              title: 'Commit request',
              text: 'The handler returns. The transaction (begin_ts, read set, write set, scheduled jobs) is sent to the committer, which assigns commit_ts and checks the write log for overlapping commits in (begin_ts, commit_ts). On conflict → retry from step 3.',
              nodes: ['tx', 'com'],
              edges: ['tx-com']
            },
            {
              title: 'Durable write',
              text: 'The committer writes new document revisions and index entries tagged with commit_ts to persistence. Only after this succeeds is the commit considered done.',
              nodes: ['com', 'per'],
              edges: ['com-per']
            },
            {
              title: 'Publish & respond',
              text: 'The commit is published into the in-memory write log: the snapshot "latest ts" advances, the subscription manager invalidates overlapping queries, and the client receives MutationResponse with ts plus transitions for its queries.',
              nodes: ['per', 'sub', 'ws'],
              edges: ['per-sub', 'sub-ws']
            }
          ]
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Why a single committer scales well enough',
          text: 'Serializing commits sounds like a bottleneck, but the committer only does validation (interval checks against recent writes) and a persistence write; all the expensive user JS runs in parallel beforehand. Commits can also be pipelined/batched to persistence. Throughput of a single deployment is bounded, but high (approximately thousands of mutations/second for small transactions) — and contention, not the committer, is usually what you hit first.'
        }
      ]
    },
    {
      id: 'storage',
      title: 'How data is actually stored',
      blocks: [
        {
          type: 'p',
          text: 'Convex uses the underlying SQL database as a dumb, durable, ordered key-value log — not as a relational schema with a table per Convex table. Approximately, there are two big physical structures:'
        },
        {
          type: 'compare',
          head: ['Physical structure', 'Key', 'Value', 'Purpose'],
          rows: [
            [
              '**documents**',
              '(document id, ts)',
              'full document JSON (or tombstone), previous ts',
              'The transaction log: every revision ever written (within retention)'
            ],
            [
              '**indexes**',
              '(index id, index key bytes, ts)',
              'document id (or deleted marker)',
              'Ordered, versioned index entries for every index incl. by_id and by_creation_time'
            ]
          ]
        },
        {
          type: 'p',
          text: 'Index keys are encoded so that byte-order matches Convex’s value ordering (`undefined < null < number < …`), and every user index implicitly has `_creationTime` and `_id` appended so keys are unique and ties are ordered. A read “at ts=T” takes, for each key, the newest entry with ts ≤ T — that’s MVCC on top of plain ordered rows.'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Why this design?',
          text: 'Because it keeps the persistence layer swappable (SQLite, Postgres, MySQL) and moves all the interesting semantics — snapshots, OCC, subscriptions, schema — into Rust code Convex controls. The SQL engine just needs ordered range scans and durable appends.'
        },
        {
          type: 'flow',
          title: 'A query read through an index at a timestamp',
          height: 400,
          nodes: [
            {
              id: 'q',
              label: 'withIndex(by_channel)',
              sub: 'eq channel = c, take(20)',
              x: 20,
              y: 40,
              w: 230,
              tone: 'yellow',
              code: ['server.dbReader', 'server.indexRange']
            },
            {
              id: 'rng',
              label: 'Key range',
              sub: '[ (c), (c, ∞) )',
              x: 320,
              y: 40,
              tone: 'purple',
              code: ['db.indexRange', 'value.id']
            },
            {
              id: 'mem',
              label: 'Recent writes',
              sub: 'in-memory, ts > persisted',
              x: 580,
              y: 40,
              w: 200,
              tone: 'red',
              code: ['db.writeLog', 'db.snapshot']
            },
            {
              id: 'idx',
              label: 'indexes rows',
              sub: 'latest ts ≤ T per key',
              x: 320,
              y: 240,
              tone: 'red',
              code: ['persistence.sqliteScan', 'persistence.sqlite']
            },
            {
              id: 'docs',
              label: 'documents rows',
              sub: 'fetch (id, ts)',
              x: 580,
              y: 240,
              w: 200,
              tone: 'red',
              code: ['persistence.documentLog', 'persistence.sqlite']
            },
            {
              id: 'rs',
              label: 'Read set',
              sub: 'range up to 20th key',
              x: 820,
              y: 140,
              w: 160,
              tone: 'plain',
              code: ['db.readSet', 'db.token']
            }
          ],
          edges: [
            {
              id: 'q-rng',
              from: 'q',
              to: 'rng',
              label: 'encode bounds',
              code: ['server.indexRange', 'server.dbReader']
            },
            {
              id: 'rng-idx',
              from: 'rng',
              to: 'idx',
              label: 'range scan @ T',
              code: ['persistence.sqliteScan', 'db.indexRange']
            },
            {
              id: 'rng-mem',
              from: 'rng',
              to: 'mem',
              label: 'merge',
              code: ['db.snapshot', 'db.writeLog']
            },
            {
              id: 'idx-docs',
              from: 'idx',
              to: 'docs',
              label: 'ids → docs',
              code: ['db.indexRange', 'persistence.sqliteScan']
            },
            {
              id: 'docs-rs',
              from: 'docs',
              to: 'rs',
              label: 'record',
              code: ['db.readSet', 'db.indexRange']
            }
          ],
          steps: [
            {
              title: 'Build the range',
              text: 'The index expression eq("channel", c) is encoded into byte bounds over the by_channel index: everything starting with key prefix (c). order("desc") just walks it backward.',
              nodes: ['q', 'rng'],
              edges: ['q-rng']
            },
            {
              title: 'Scan the index at T',
              text: 'The database layer scans index entries in that key range, keeping for each key the newest entry with ts ≤ T, skipping deleted markers. Results come out in index order.',
              nodes: ['rng', 'idx'],
              edges: ['rng-idx']
            },
            {
              title: 'Merge recent state',
              text: 'Approximately: very recent commits and caches in memory are consulted so reads don\'t always hit the SQL store. Either way the result must equal "the database as of T".',
              nodes: ['rng', 'mem'],
              edges: ['rng-mem']
            },
            {
              title: 'Load documents',
              text: 'For each index hit, the document revision for that id at ts ≤ T is loaded (from cache or the documents log). take(20) stops after 20.',
              nodes: ['idx', 'docs'],
              edges: ['idx-docs']
            },
            {
              title: 'Record what was read',
              text: 'The interval actually traversed — from the start bound to the 20th key — is added to the read set, along with bytes/docs scanned for limit accounting.',
              nodes: ['docs', 'rs'],
              edges: ['docs-rs']
            },
            {
              title: 'Why .filter is expensive',
              text: 'If instead you had used .filter(channel == c) on a full table scan, steps 2–4 would iterate the whole by_creation_time index and the read set would be the entire table. Indexes are the only way to narrow scans.',
              nodes: ['q', 'idx', 'rs']
            }
          ]
        }
      ]
    },
    {
      id: 'system-tables',
      title: 'System tables & metadata',
      blocks: [
        {
          type: 'p',
          text: 'Convex dogfoods its own database for metadata. Tables, indexes, schemas, modules, scheduled jobs and file metadata are stored as documents in system tables (approximately `_tables`, `_index`, `_schemas`, `_modules`,`_scheduled_functions`, `_storage`, `_cron_jobs`…). That gives metadata the same transactional guarantees as your data: scheduling a function in a mutation is just an insert into a system table, committed atomically with your writes.'
        },
        {
          type: 'code',
          title: 'Reading system tables',
          lang: 'ts',
          code: 'export const pendingJobs = query({\n  args: {},\n  handler: async (context) => {\n    // Only some system tables are exposed via context.db.system\n    const jobs = await context.db.system.query("_scheduled_functions").collect();\n    return jobs.filter((job) => job.state.kind === "pending");\n  },\n});\n\nexport const fileMeta = query({\n  args: { id: v.id("_storage") },\n  handler: (context, { id }) => context.db.system.get(id), // { sha256, size, contentType, ... }\n});'
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Table numbers & IDs',
          text: 'Each table has a numeric identifier; document IDs encode the table number plus a random internal id (and a checksum), rendered as a string. That’s why `v.id("users")` can validate that an id belongs to a specific table, and why`context.db.get(id)` doesn’t need the table name.'
        }
      ]
    },
    {
      id: 'deploy',
      title: 'Push & deploy: what `npx convex dev` really does',
      blocks: [
        {
          type: 'flow',
          title: 'npx convex dev / deploy',
          height: 330,
          nodes: [
            {
              id: 'cli',
              label: 'CLI',
              sub: 'watch convex/',
              x: 20,
              y: 130,
              tone: 'yellow',
              code: ['cli.push', 'cli.useNode']
            },
            {
              id: 'esb',
              label: 'esbuild bundle',
              sub: 'per runtime',
              x: 230,
              y: 30,
              tone: 'yellow',
              code: ['cli.bundle', 'cli.useNode']
            },
            {
              id: 'gen',
              label: 'Codegen',
              sub: '_generated/*',
              x: 230,
              y: 230,
              tone: 'plain',
              code: ['cli.codegen', 'server.anyApi']
            },
            {
              id: 'up',
              label: 'Upload',
              sub: 'modules + schema',
              x: 450,
              y: 130,
              tone: 'purple',
              code: ['cli.push']
            },
            {
              id: 'an',
              label: 'Analyze',
              sub: 'exports, validators',
              x: 660,
              y: 30,
              tone: 'purple',
              code: ['cli.push', 'server.registration']
            },
            {
              id: 'sc',
              label: 'Schema check',
              sub: 'backfill indexes',
              x: 660,
              y: 230,
              tone: 'red',
              code: ['cli.push', 'values.validators']
            },
            {
              id: 'live',
              label: 'Atomic switch',
              sub: 'new code live',
              x: 830,
              y: 130,
              w: 150,
              tone: 'red',
              code: ['cli.push']
            }
          ],
          edges: [
            {
              id: 'cli-esb',
              from: 'cli',
              to: 'esb',
              code: ['cli.bundle']
            },
            {
              id: 'cli-gen',
              from: 'cli',
              to: 'gen',
              code: ['cli.codegen']
            },
            {
              id: 'esb-up',
              from: 'esb',
              to: 'up',
              code: ['cli.push']
            },
            {
              id: 'up-an',
              from: 'up',
              to: 'an',
              code: ['cli.push']
            },
            {
              id: 'up-sc',
              from: 'up',
              to: 'sc',
              code: ['cli.push']
            },
            {
              id: 'an-live',
              from: 'an',
              to: 'live'
            },
            {
              id: 'sc-live',
              from: 'sc',
              to: 'live'
            }
          ],
          steps: [
            {
              title: 'Bundle',
              text: 'The CLI bundles every file in convex/ with esbuild — one bundle set for the Convex runtime, another for "use node" files.',
              nodes: ['cli', 'esb'],
              edges: ['cli-esb']
            },
            {
              title: 'Generate types',
              text: 'convex/_generated/api.d.ts, server.d.ts and dataModel.d.ts are regenerated from your exports and schema so api.foo.bar and Doc<"table"> are typed end-to-end.',
              nodes: ['cli', 'gen'],
              edges: ['cli-gen']
            },
            {
              title: 'Upload',
              text: 'Bundled modules, source maps, the schema and auth config are pushed to the deployment.',
              nodes: ['esb', 'up'],
              edges: ['esb-up']
            },
            {
              title: 'Analyze',
              text: 'The backend loads the modules in an isolate to discover exported functions, their type (query/mutation/action), visibility, argument and return validators, HTTP routes and crons.',
              nodes: ['up', 'an'],
              edges: ['up-an']
            },
            {
              title: 'Validate schema & build indexes',
              text: 'If schema validation is on, existing documents are checked against the new schema; new indexes are backfilled in the background. Pushing a schema that existing data violates fails the push.',
              nodes: ['up', 'sc'],
              edges: ['up-sc']
            },
            {
              title: 'Go live atomically',
              text: 'Once everything is ready, the new module version, schema and indexes are committed as metadata in one step. New function calls use new code; there is no partially deployed state.',
              nodes: ['an', 'sc', 'live'],
              edges: ['an-live', 'sc-live']
            }
          ]
        }
      ]
    },
    {
      id: 'search',
      title: 'Text search, vector search, file storage',
      blocks: [
        {
          type: 'compare',
          head: ['Feature', 'How it’s built (approximately)', 'Consistency'],
          rows: [
            [
              'Full-text search (searchIndex)',
              'Inverted index built on Tantivy (Rust Lucene-like); recent writes held in memory and merged with on-disk segments',
              'Transactional & reactive: search queries are subscribable and see your writes'
            ],
            [
              'Vector search (vectorIndex)',
              '[[ann|ANN]] index over float vectors with filter fields; stored in segments, recent writes merged',
              'Only callable from actions (context.vectorSearch); returns ids + scores'
            ],
            [
              'File storage',
              'Blobs in object storage (S3 in cloud, local disk self-host); metadata row in _storage',
              'Metadata is transactional; upload via generateUploadUrl, serve via getUrl / HTTP actions'
            ]
          ]
        },
        {
          type: 'code',
          title: 'Search & vector index definitions',
          lang: 'ts',
          code: 'export default defineSchema({\n  messages: defineTable({ channel: v.id("channels"), body: v.string() })\n    .index("by_channel", ["channel"])\n    .searchIndex("search_body", { searchField: "body", filterFields: ["channel"] }),\n  chunks: defineTable({ docId: v.id("docs"), text: v.string(), embedding: v.array(v.float64()) })\n    .vectorIndex("by_embedding", { vectorField: "embedding", dimensions: 1536, filterFields: ["docId"] }),\n});\n\n// query (reactive)\ncontext.db.query("messages").withSearchIndex("search_body", (search) =>\n  search.search("body", "hello world").eq("channel", c)).take(10);\n\n// action (not reactive)\nconst hits = await context.vectorSearch("chunks", "by_embedding", { vector, limit: 8 });'
        }
      ]
    },
    {
      id: 'components',
      title: 'Components: isolated namespaces',
      blocks: [
        {
          type: 'p',
          text: '**Convex components** (e.g. `@convex-dev/aggregate`, `rate-limiter`, `workpool`,`workflow`, `presence`) are mini Convex backends installed into your app via `convex.config.ts`. Each component has its **own tables, functions and scheduler namespace**: your code can’t read its tables directly and it can’t read yours. You interact via its API (`components.aggregate.…`). Calls into a component from a mutation run in the *same transaction* — so a component write commits or rolls back with yours.'
        },
        {
          type: 'code',
          title: 'convex/convex.config.ts',
          lang: 'ts',
          code: 'import { defineApp } from "convex/server";\nimport aggregate from "@convex-dev/aggregate/convex.config";\nimport rateLimiter from "@convex-dev/rate-limiter/convex.config";\n\nconst app = defineApp();\napp.use(aggregate, { name: "leaderboard" });\napp.use(rateLimiter);\nexport default app;'
        },
        {
          type: 'callout',
          kind: 'analogy',
          text: 'Components are like npm packages that come with their own database schema — but sandboxed, so a buggy library can’t corrupt your tables, and still transactional with your code.'
        }
      ]
    },
    {
      id: 'self-host',
      title: 'Self-hosting and operations',
      blocks: [
        {
          type: 'list',
          items: [
            '**Docker:** the `convex-backend` image plus a `dashboard` image. Default persistence is SQLite on a volume; point it at Postgres or MySQL via a database URL env var for production. Files go to local disk or S3-compatible storage.',
            '**CLI:** set `CONVEX_SELF_HOSTED_URL` and `CONVEX_SELF_HOSTED_ADMIN_KEY` (generated by a script in the container) and use `npx convex dev/deploy` as usual.',
            '**Node actions** self-hosted run in a local Node process rather than Lambda.',
            '**Data out:** snapshot export/import (`npx convex export / import`), streaming export to warehouses (e.g. via Fivetran/Airbyte), log streams (Axiom, Datadog, webhooks) on paid cloud plans.',
            '**Backups:** cloud offers scheduled backups and restores; self-host you back up the persistence database + file storage.'
          ]
        },
        {
          type: 'code',
          title: 'Self-host quickstart (approximate)',
          lang: 'bash',
          code: 'curl -O https://raw.githubusercontent.com/get-convex/convex-backend/main/self-hosted/docker/docker-compose.yml\ndocker compose up -d\ndocker compose exec backend ./generate_admin_key.sh\n# .env.local\nCONVEX_SELF_HOSTED_URL=http://127.0.0.1:3210\nCONVEX_SELF_HOSTED_ADMIN_KEY=<key>\nnpx convex dev'
        },
        {
          type: 'callout',
          kind: 'rule',
          text: 'If you remember one sentence: *Convex is a Rust process that turns an ordered SQL log into a serializable, reactive, versioned document database, and runs your TypeScript inside V8 next to it.*'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: "Why can't a file marked 'use node' export a mutation?",
          options: [
            'Node is too slow',
            'Mutations must run in the deterministic V8 runtime colocated with the database; Node actions run in a separate executor',
            'It can, with a flag',
            'Because Node lacks TypeScript'
          ],
          answer: 1,
          explain:
            'Queries and mutations need the deterministic, sandboxed Convex runtime that records read sets and runs close to the database. The Node executor is a separate environment used only for actions.',
          conceptId: 'isolate-runtime'
        },
        {
          type: 'check',
          q: 'Approximately how is a Convex table stored in Postgres when self-hosting with Postgres?',
          options: [
            'One Postgres table per Convex table with columns per field',
            'All tables share generic documents/indexes tables keyed by id+ts and index id+key+ts',
            'As a single JSON value in one row per table',
            'In Postgres large objects'
          ],
          answer: 1,
          explain:
            'Convex treats persistence as an ordered log/key-value store. Documents and index entries for every table live in shared physical tables, versioned by timestamp. Schema and semantics are enforced in Rust.',
          conceptId: 'isolate-runtime'
        },
        {
          type: 'check',
          q: 'You add a new index to schema.ts on a table with 5M rows and push. What happens?',
          options: [
            'The push blocks writes until done',
            'The index is backfilled before the push completes; queries using it work once live',
            'You must write a migration to build it',
            'The index only covers new documents'
          ],
          answer: 1,
          explain:
            'Convex backfills new indexes as part of the push (approximately: in the background, without blocking writes), and only switches to the new schema once the index is ready. You never get an index covering only part of the table.',
          conceptId: 'log-structured-storage'
        },
        {
          type: 'check',
          q: 'Where can you call vector search?',
          options: ['Queries only', 'Actions (context.vectorSearch)', 'Mutations only', 'Anywhere'],
          answer: 1,
          explain:
            'Vector search is exposed via context.vectorSearch in actions. It returns ids and scores; load documents with context.runQuery. Full-text search, by contrast, works in queries and is reactive.',
          conceptId: 'log-structured-storage'
        },
        {
          type: 'check',
          q: "What's the default persistence backend of a fresh self-hosted Convex Docker setup?",
          options: ['Postgres', 'SQLite', 'MySQL', 'RocksDB'],
          answer: 1,
          explain:
            'SQLite on a mounted volume by default; Postgres and MySQL are supported via configuration for production setups.',
          conceptId: 'push-pipeline'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['isolate-runtime', 'log-structured-storage', 'push-pipeline'],
  glossary: [
    {
      id: 'ann',
      term: 'ANN (approximate nearest neighbour)',
      definition:
        'A fast search that finds vectors close to a query vector without comparing against every stored vector.'
    }
  ]
};
