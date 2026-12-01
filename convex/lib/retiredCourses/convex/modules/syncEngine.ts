import type { ModulePack } from '../../../courseSchema';

export const syncEngineModule: ModulePack = {
  id: 'sync-engine',
  n: 5,
  title: 'The Sync Engine',
  kicker: 'How a useQuery stays correct forever',
  minutes: 50,
  summary:
    'Client query sets, the WebSocket protocol, transitions and StateVersions, read-set invalidation, read-your-writes, optimistic updates, reconnects and auth.',
  sections: [
    {
      id: 'big-idea',
      title: 'The big idea: subscriptions, not requests',
      blocks: [
        {
          type: 'p',
          text: 'In a typical stack, the client *asks* for data ([[rest|REST]] or GraphQL), caches it, and then guesses when the cache is stale. In Convex, the client *subscribes* to a query function with specific arguments, and the server takes responsibility for telling it — precisely and promptly — whenever the result changes. There is no client cache to invalidate by hand, no refetch-on-focus heuristics, no websocket channel you design yourself.'
        },
        {
          type: 'p',
          text: 'The “sync engine” is the machinery that makes this work end-to-end. It has four parts you should be able to draw from memory:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**The client** (`ConvexReactClient` → `BaseConvexClient` → a WebSocket manager) holding a local *query set*.',
            '**The sync protocol** — a small set of JSON messages over one WebSocket.',
            '**The sync worker** on the server — one per connection, holding that client’s subscriptions.',
            '**The subscription manager** — matches every commit’s write set against all live read sets.'
          ]
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Queries are pure functions of (args, identity, database@ts)',
          text: 'That one fact powers everything. Because a query is deterministic and reads only the database, its result can only change if a write lands inside its read set. So the server knows *exactly* when to re-run it — no polling, no expiry timers, no false negatives.'
        },
        {
          type: 'keyterms',
          terms: [
            {
              term: 'Query set',
              def: 'The set of (queryId → function path, args) the client currently wants. Versioned by an integer querySet version.'
            },
            {
              term: 'QueryId',
              def: 'Small integer the client assigns to each distinct subscription (function + args). Server results are keyed by it.'
            },
            {
              term: 'StateVersion',
              def: '{ querySet, identity, ts }: which query set, which auth identity, and which database timestamp a client view corresponds to.'
            },
            {
              term: 'Transition',
              def: 'Server → client message moving the client from startVersion to endVersion, with a list of query modifications.'
            },
            {
              term: 'Sync worker',
              def: "Server-side task per WebSocket that tracks the client's queries, re-runs invalidated ones, and sends transitions."
            },
            {
              term: 'Subscription manager',
              def: 'Server component that indexes all active read sets so each commit can find the subscriptions it invalidates.'
            },
            {
              term: 'Optimistic update',
              def: "A local, temporary patch to query results applied immediately on mutation, removed once the server's authoritative result arrives."
            }
          ]
        }
      ]
    },
    {
      id: 'client',
      title: 'The client stack',
      blocks: [
        {
          type: 'list',
          ordered: true,
          items: [
            '**React components** call `useQuery`, `useMutation` and `usePaginatedQuery`.',
            '**ConvexReactClient** wraps `BaseConvexClient` and maps React hooks to subscriptions (`watchQuery`), sharing one subscription between identical function and argument pairs.',
            '**BaseConvexClient** owns the local query set, the remote query results, the optimistic update layer, the request manager for in-flight mutations and actions, and the auth manager.',
            '**WebSocketManager** owns the single socket: reconnection with backoff, and ping and pong.',
            'All of it talks to the deployment over one WebSocket at `wss://<deployment>.convex.cloud/api/<version>/sync`. One socket per client, no matter how many components call `useQuery`.'
          ]
        },
        {
          type: 'list',
          items: [
            '**Deduplication.** Ten components calling `useQuery(api.msgs.list, { channel })` with equal args share *one* query id and one server subscription. Args are compared by their serialized JSON form (Convex values).',
            '**Reference counting.** When the last component using a query unmounts, the client removes it from the query set (sends a `Remove`).',
            '**Batching.** Changes to the query set made in the same tick are coalesced into one `ModifyQuerySet` message.',
            '**Atomic React updates.** When a transition arrives, every affected query is updated in a single batch, so the UI never renders half of one database state and half of another.'
          ]
        },
        {
          type: 'code',
          title: 'src/main.tsx — the whole setup',
          lang: 'ts',
          code: 'import { ConvexProvider, ConvexReactClient } from "convex/react";\n\nconst convex = new ConvexReactClient(import.meta.env.VITE_CONVEX_URL);\n\ncreateRoot(document.getElementById("root")!).render(\n  <ConvexProvider client={convex}>\n    <App />\n  </ConvexProvider>,\n);\n\n// anywhere:\nfunction Channel({ id }: { id: Id<"channels"> }) {\n  const messages = useQuery(api.messages.list, { channel: id }); // undefined while loading\n  const send = useMutation(api.messages.send);\n  if (messages === undefined) return <Spinner />;\n  return <List items={messages} onSend={(body) => send({ channel: id, body })} />;\n}'
        }
      ]
    },
    {
      id: 'protocol',
      title: 'The wire protocol',
      blocks: [
        {
          type: 'p',
          text: 'The protocol is small enough to memorize. Field names below are close to the real JSON (the client is open source in the `convex` npm package under `browser/sync`), but treat exact shapes as approximate.'
        },
        {
          type: 'compare',
          caption: 'Messages over the sync WebSocket',
          head: ['Direction', 'Message', 'Main fields'],
          rows: [
            ['client to server', '`Connect`', 'sessionId, connectionCount, lastCloseReason, maxObservedTimestamp'],
            [
              'client to server',
              '`ModifyQuerySet`',
              'baseVersion, newVersion, modifications: Add {queryId, udfPath, args} or Remove {queryId}'
            ],
            ['client to server', '`Mutation` and `Action`', 'requestId, udfPath, args'],
            ['client to server', '`Authenticate`', 'baseVersion, tokenType, value'],
            [
              'server to client',
              '`Transition`',
              'startVersion, endVersion, modifications: QueryUpdated, QueryFailed or QueryRemoved'
            ],
            ['server to client', '`MutationResponse`', 'requestId, success, result, ts, logLines'],
            ['server to client', '`ActionResponse`', 'requestId, success, result'],
            ['server to client', '`AuthError`, `FatalError`, `Ping`', 'error details, or nothing']
          ]
        },
        {
          type: 'p',
          text: 'A `StateVersion` is `{ querySet, identity, ts }`: which queries the client asked for, who it is, and the database timestamp the results reflect.'
        },
        {
          type: 'p',
          text: 'The `StateVersion` is the heart of it. It says: “these query results correspond to *query set version N*, evaluated as *identity version M*, at *database timestamp T*.” The client applies a `Transition`only if its `startVersion` equals the client’s current version, which guarantees the client never jumps to a state that skips a query-set or auth change it made.'
        }
      ]
    },
    {
      id: 'subscribe',
      title: 'Lifecycle of a subscription',
      blocks: [
        {
          type: 'flow',
          title: 'useQuery → first result',
          height: 430,
          nodes: [
            {
              id: 'cmp',
              label: 'React component',
              sub: 'useQuery(api.msgs.list, {c})',
              x: 20,
              y: 40,
              w: 210,
              tone: 'yellow',
              code: ['client.useQuery', 'client.useSubscription', 'client.useQueries']
            },
            {
              id: 'cli',
              label: 'BaseConvexClient',
              sub: 'query set v7 → v8',
              x: 20,
              y: 250,
              w: 210,
              tone: 'yellow',
              code: ['client.base', 'client.localState', 'client.subscribe']
            },
            {
              id: 'sw',
              label: 'Sync worker',
              sub: 'per connection',
              x: 330,
              y: 250,
              tone: 'purple',
              code: ['sync.worker', 'sync.state', 'sync.wsHandler']
            },
            {
              id: 'cache',
              label: 'Query cache',
              sub: 'path+args+identity',
              x: 330,
              y: 40,
              tone: 'plain',
              code: ['cache.udf', 'application.query']
            },
            {
              id: 'fr',
              label: 'Function runner',
              sub: 'V8 isolate @ ts',
              x: 580,
              y: 250,
              tone: 'purple',
              code: ['runner.functionRunner', 'isolate.v8', 'isolate.client']
            },
            {
              id: 'db',
              label: 'Database',
              sub: 'indexes @ ts',
              x: 800,
              y: 250,
              w: 170,
              tone: 'red',
              code: ['db.indexRange', 'db.snapshot', 'persistence.sqliteScan']
            },
            {
              id: 'sub',
              label: 'Subscription mgr',
              sub: 'read set registered',
              x: 580,
              y: 40,
              w: 190,
              tone: 'red',
              code: ['db.subscriptions', 'db.token']
            }
          ],
          edges: [
            {
              id: 'c-cli',
              from: 'cmp',
              to: 'cli',
              label: 'watchQuery',
              code: ['client.reactClient', 'client.useQueries']
            },
            {
              id: 'cli-sw',
              from: 'cli',
              to: 'sw',
              label: 'ModifyQuerySet Add{q12}',
              code: ['client.localState', 'client.protocol']
            },
            {
              id: 'sw-cache',
              from: 'sw',
              to: 'cache',
              label: 'lookup',
              code: ['application.query', 'cache.udf']
            },
            {
              id: 'sw-fr',
              from: 'sw',
              to: 'fr',
              label: 'run @ ts',
              code: ['sync.runQuery', 'server.queryCtx']
            },
            {
              id: 'fr-db',
              from: 'fr',
              to: 'db',
              label: 'index reads',
              code: ['db.indexRange', 'server.dbReader', 'isolate.syscalls']
            },
            {
              id: 'sw-sub',
              from: 'sw',
              to: 'sub',
              label: 'subscribe(read set)',
              code: ['db.subscriptions', 'db.readSet']
            },
            {
              id: 'sw-cli',
              from: 'sw',
              to: 'cli',
              label: 'Transition v7→v8',
              code: ['sync.transition', 'client.protocolServer', 'client.remoteQuerySet']
            },
            {
              id: 'cli-c',
              from: 'cli',
              to: 'cmp',
              label: 're-render',
              code: ['client.notifyQueryResults', 'client.useSubscription']
            }
          ],
          steps: [
            {
              title: 'Component mounts',
              text: 'useQuery returns undefined immediately (loading). ConvexReactClient checks whether an identical (path, args) subscription already exists; if so it just adds a listener and you are done.',
              nodes: ['cmp', 'cli'],
              edges: ['c-cli']
            },
            {
              title: 'Query set changes',
              text: 'The client assigns queryId 12, bumps its query set from version 7 to 8 and sends ModifyQuerySet {baseVersion: 7, newVersion: 8, modifications: [Add {queryId: 12, udfPath: "msgs:list", args: [{c}]}]}.',
              nodes: ['cli', 'sw'],
              edges: ['cli-sw']
            },
            {
              title: 'Cache check',
              text: 'The sync worker picks a timestamp to evaluate at (≥ anything the client has already seen) and asks the query cache for (path, args, identity). A cached result is reusable if its read set has not been touched by any write between when it was computed and the target ts.',
              nodes: ['sw', 'cache'],
              edges: ['sw-cache']
            },
            {
              title: 'Execute on a miss',
              text: 'On a miss the function runner executes the query in a V8 isolate against a snapshot at that ts, recording every index range it reads.',
              nodes: ['sw', 'fr', 'db'],
              edges: ['sw-fr', 'fr-db']
            },
            {
              title: 'Register the read set',
              text: 'The result plus its read set (index ranges) are stored. The read set is registered with the subscription manager so future commits can find this subscription.',
              nodes: ['sw', 'sub'],
              edges: ['sw-sub']
            },
            {
              title: 'Transition to the client',
              text: 'The worker sends Transition {startVersion: {querySet: 7, identity, ts: T0}, endVersion: {querySet: 8, identity, ts: T1}, modifications: [QueryUpdated {queryId: 12, value}]}. If other queries also changed by T1 they are included in the same transition.',
              nodes: ['sw', 'cli'],
              edges: ['sw-cli']
            },
            {
              title: 'React renders',
              text: 'The client applies the transition atomically, recomputes optimistic layers on top, and notifies every listener of queryId 12. useQuery now returns the array.',
              nodes: ['cli', 'cmp'],
              edges: ['cli-c']
            }
          ]
        }
      ]
    },
    {
      id: 'invalidation',
      title: 'Write → invalidate → re-run → push',
      blocks: [
        {
          type: 'p',
          text: 'Here is the reactive loop. It reuses the read sets from Module 4. After the committer makes a transaction durable, the commit is appended to an in-memory log of recent writes. The subscription manager walks new commits and, for each written index key, finds every subscription whose read set contains a range covering that key.'
        },
        {
          type: 'flow',
          title: 'One mutation updates every relevant screen',
          height: 430,
          caption: 'No polling, no pub/sub topics you design: the read set *is* the topic.',
          nodes: [
            {
              id: 'b',
              label: 'Client B',
              sub: 'useMutation(send)',
              x: 20,
              y: 40,
              tone: 'purple',
              code: ['client.enqueueMutation', 'client.protocol']
            },
            {
              id: 'com',
              label: 'Committer',
              sub: 'commit_ts = 900',
              x: 260,
              y: 40,
              tone: 'red',
              code: ['db.committer', 'db.occ', 'db.nextCommitTs']
            },
            {
              id: 'log',
              label: 'Write log',
              sub: 'msgs.by_channel[c]',
              x: 500,
              y: 40,
              tone: 'red',
              code: ['db.writeLog', 'db.publish']
            },
            {
              id: 'sub',
              label: 'Subscription mgr',
              sub: 'range overlap?',
              x: 760,
              y: 40,
              w: 200,
              tone: 'red',
              code: ['db.subscriptions', 'db.subscriptionMatch']
            },
            {
              id: 'swA',
              label: 'Sync worker A',
              sub: 'q12 invalidated',
              x: 760,
              y: 250,
              w: 200,
              tone: 'purple',
              code: ['sync.worker', 'sync.beginUpdate']
            },
            {
              id: 'fr',
              label: 'Function runner',
              sub: 're-run q12 @ 900',
              x: 500,
              y: 250,
              tone: 'purple',
              code: ['sync.runQuery', 'runner.functionRunner', 'cache.udf']
            },
            {
              id: 'a',
              label: 'Client A',
              sub: 'useQuery(list,{c})',
              x: 20,
              y: 250,
              tone: 'yellow',
              code: ['client.useQuery', 'client.reactClient']
            }
          ],
          edges: [
            {
              id: 'b-com',
              from: 'b',
              to: 'com',
              label: 'Mutation',
              code: ['sync.mutation', 'application.mutation', 'client.protocol']
            },
            {
              id: 'com-log',
              from: 'com',
              to: 'log',
              label: 'append',
              code: ['db.publish', 'db.writeLog']
            },
            {
              id: 'log-sub',
              from: 'log',
              to: 'sub',
              label: 'new writes',
              code: ['db.subscriptions', 'db.writeLog']
            },
            {
              id: 'sub-sw',
              from: 'sub',
              to: 'swA',
              label: 'invalidate',
              code: ['db.subscriptionMatch', 'sync.worker']
            },
            {
              id: 'sw-fr',
              from: 'swA',
              to: 'fr',
              label: 're-execute',
              code: ['sync.runQuery', 'sync.beginUpdate']
            },
            {
              id: 'fr-a',
              from: 'fr',
              to: 'a',
              label: 'Transition (QueryUpdated)',
              code: ['sync.transition', 'client.remoteQuerySet']
            },
            {
              id: 'com-b',
              from: 'com',
              to: 'b',
              label: 'MutationResponse ts=900',
              code: ['sync.mutation', 'client.requestManager', 'client.protocolServer']
            }
          ],
          steps: [
            {
              title: 'A mutation commits',
              text: 'Client B calls send({channel: c, body}). The mutation runs, passes OCC validation, and is committed at ts=900. It inserted a doc whose index entries include messages.by_channel = (c, _creationTime, _id).',
              nodes: ['b', 'com'],
              edges: ['b-com']
            },
            {
              title: 'Writes become visible to the sync layer',
              text: 'The commit is appended to the in-memory write log. Only after it is durable in persistence does it become visible to readers and subscriptions.',
              nodes: ['com', 'log'],
              edges: ['com-log']
            },
            {
              title: 'Find overlapping read sets',
              text: "For each written index key the subscription manager looks up subscriptions whose recorded ranges contain it. Client A's q12 read by_channel ∈ [c, c+∞) — overlap. A query on channel d would not be touched.",
              nodes: ['log', 'sub'],
              edges: ['log-sub']
            },
            {
              title: 'Notify the owning sync workers',
              text: "Each affected subscription's sync worker is told its query is invalid as of ts=900. Workers for unaffected clients do nothing at all.",
              nodes: ['sub', 'swA'],
              edges: ['sub-sw']
            },
            {
              title: 'Re-run (or reuse) at the new ts',
              text: 'Worker A re-executes q12 at ts=900 (or reuses a cache entry if another client already recomputed the same path+args+identity). A fresh read set replaces the old one.',
              nodes: ['swA', 'fr'],
              edges: ['sw-fr']
            },
            {
              title: 'Push one consistent transition',
              text: "All of A's queries that changed are bundled into one Transition ending at ts=900. If the new result equals the old one, the server may skip sending a value — but the version still advances.",
              nodes: ['fr', 'a'],
              edges: ['fr-a']
            },
            {
              title: 'Meanwhile, B gets its answer',
              text: "B receives MutationResponse {success, result, ts: 900}. B's own subscriptions will reflect the write once B receives a transition with ts ≥ 900 — that's the read-your-writes rule.",
              nodes: ['com', 'b'],
              edges: ['com-b']
            }
          ]
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Why not just diff results?',
          text: 'Re-running every query after every write would be O(queries × writes). Indexing read sets turns it into “find subscriptions whose ranges contain these keys” — an interval lookup — so cost scales with the queries that actually changed. (The precise data structure is an implementation detail; think “interval index over read ranges.”)'
        }
      ]
    },
    {
      id: 'consistency',
      title: 'Consistency: one timestamp for the whole screen',
      blocks: [
        {
          type: 'p',
          text: 'A sync worker evaluates **all of a client’s queries at the same timestamp** before sending a transition. This is a big deal and is easy to miss:'
        },
        {
          type: 'list',
          items: [
            'A “unread count” badge and the message list can never disagree, even though they are separate queries.',
            'You never see a parent document updated while its children query still shows the old state.',
            'The client’s view moves forward monotonically in time: ts never goes backward, even across reconnects (the client sends `maxObservedTimestamp` on `Connect`).'
          ]
        },
        {
          type: 'callout',
          kind: 'analogy',
          text: 'Think of each Transition as a frame in a film. Every query on screen is drawn from the same frame. Other systems give you each query from a different frame and hope you don’t notice.'
        },
        {
          type: 'compare',
          caption: 'How consistency compares',
          head: ['', 'REST + React Query', 'Firebase Realtime Database / Firestore listeners', 'Convex'],
          rows: [
            ['Freshness', 'Polling / manual invalidation', 'Push per listener', 'Push per subscription, automatic'],
            ['Cross-query consistency', 'None', 'Per listener (can disagree)', 'All queries at one ts'],
            [
              'Server logic in the read',
              'Yes (endpoint)',
              'Limited (rules + query shapes)',
              'Arbitrary TypeScript function'
            ],
            [
              'Read-your-writes',
              'Manual (invalidate after mutate)',
              'Local cache latency compensation',
              'Guaranteed by ts ordering'
            ],
            ['Joins / aggregation reactive?', 'No', 'Client-side', 'Yes — the function is the subscription']
          ]
        }
      ]
    },
    {
      id: 'ryw',
      title: 'Mutations, ordering and read-your-writes',
      blocks: [
        {
          type: 'p',
          text: 'Three guarantees for mutations sent from one client:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**Ordered:** mutations from a single client are executed in the order they were sent (the client queues them on the socket; the server processes them serially per session).',
            '**Exactly-once-ish on reconnect:** each carries a `requestId`; if the socket drops, unacknowledged mutations are resent and the server deduplicates by session + request id, so a retry after a disconnect doesn’t double-apply (approximately; details in the client source).',
            '**Read-your-writes:** the `await mutation()` promise resolves only after the client has applied a Transition whose `ts` ≥ the mutation’s commit `ts`. When your `await` returns, every `useQuery` already reflects the write.'
          ]
        },
        {
          type: 'code',
          title: 'Read-your-writes in practice',
          lang: 'ts',
          code: 'const create = useMutation(api.todos.create);\nconst todos = useQuery(api.todos.list);\n\nasync function onAdd(text: string) {\n  const id = await create({ text });\n  // Guaranteed: `todos` (on the next render) already includes `id`.\n  // No refetch, no invalidateQueries(["todos"]), no race.\n  setSelected(id);\n}'
        }
      ]
    },
    {
      id: 'optimistic',
      title: 'Optimistic updates',
      blocks: [
        {
          type: 'p',
          text: 'Round-trip latency is still latency. `useMutation(fn).withOptimisticUpdate(cb)` lets you patch local query results instantly. The client keeps these patches as a *layer* on top of the server results:'
        },
        {
          type: 'code',
          title: 'Optimistic send',
          lang: 'ts',
          code: 'const send = useMutation(api.messages.send).withOptimisticUpdate(\n  (localStore, { channel, body }) => {\n    const current = localStore.getQuery(api.messages.list, { channel });\n    if (current === undefined) return; // query not loaded: nothing to patch\n    localStore.setQuery(api.messages.list, { channel }, [\n      ...current,\n      { _id: crypto.randomUUID() as Id<"messages">, _creationTime: Date.now(), channel, body },\n    ]);\n  },\n);'
        },
        {
          type: 'flow',
          title: 'Optimistic update lifecycle',
          height: 400,
          nodes: [
            {
              id: 'ui',
              label: 'UI',
              sub: 'shows messages',
              x: 20,
              y: 160,
              tone: 'yellow',
              code: ['client.useSubscription', 'client.notifyQueryResults']
            },
            {
              id: 'opt',
              label: 'Optimistic layer',
              sub: 'pending: send#41',
              x: 270,
              y: 40,
              w: 190,
              tone: 'yellow',
              code: ['client.optimistic', 'client.enqueueMutation']
            },
            {
              id: 'srv',
              label: 'Server results',
              sub: 'q12 @ ts',
              x: 270,
              y: 280,
              w: 190,
              tone: 'purple',
              code: ['client.remoteQuerySet', 'client.notifyQueryResults']
            },
            {
              id: 'ws',
              label: 'WebSocket',
              sub: 'Mutation req 41',
              x: 540,
              y: 160,
              tone: 'plain',
              code: ['client.websocket', 'client.reconnect', 'client.onOpen']
            },
            {
              id: 'be',
              label: 'Backend',
              sub: 'commit ts=900',
              x: 790,
              y: 160,
              tone: 'red',
              code: ['sync.mutation', 'application.mutation', 'db.committer']
            }
          ],
          edges: [
            {
              id: 'ui-opt',
              from: 'ui',
              to: 'opt',
              label: 'apply update',
              code: ['client.enqueueMutation', 'client.optimistic']
            },
            {
              id: 'opt-ui',
              from: 'opt',
              to: 'ui',
              label: 'instant render',
              code: ['client.notifyQueryResults', 'client.optimistic']
            },
            {
              id: 'ui-ws',
              from: 'opt',
              to: 'ws',
              label: 'send',
              code: ['client.enqueueMutation', 'client.protocol']
            },
            {
              id: 'ws-be',
              from: 'ws',
              to: 'be',
              label: 'Mutation',
              code: ['sync.mutation', 'client.protocol']
            },
            {
              id: 'be-ws',
              from: 'be',
              to: 'ws',
              label: 'Response + Transition',
              code: ['client.requestManager', 'sync.transition', 'client.protocolServer']
            },
            {
              id: 'ws-srv',
              from: 'ws',
              to: 'srv',
              label: 'apply ts=900',
              code: ['client.remoteQuerySet', 'client.requestManager']
            },
            {
              id: 'srv-ui',
              from: 'srv',
              to: 'ui',
              label: 'authoritative',
              code: ['client.notifyQueryResults', 'client.optimistic']
            }
          ],
          steps: [
            {
              title: 'Call the mutation',
              text: "The client runs your optimistic update function against a local store view of current query results and records the patch as a layer tagged with the mutation's requestId.",
              nodes: ['ui', 'opt'],
              edges: ['ui-opt']
            },
            {
              title: 'Render immediately',
              text: 'Every useQuery whose result was touched re-renders with the optimistic value. The user sees their message in ~0ms.',
              nodes: ['opt', 'ui'],
              edges: ['opt-ui']
            },
            {
              title: 'Send the real mutation',
              text: 'In parallel, Mutation {requestId: 41, udfPath, args} goes over the socket.',
              nodes: ['opt', 'ws', 'be'],
              edges: ['ui-ws', 'ws-be']
            },
            {
              title: 'Server commits and pushes',
              text: 'The mutation commits at ts=900. The client receives MutationResponse {ts: 900} and, separately, a Transition containing the real updated q12.',
              nodes: ['be', 'ws'],
              edges: ['be-ws']
            },
            {
              title: 'Drop the layer, show the truth',
              text: "Once the client's server view reaches ts ≥ 900, the optimistic layer for request 41 is removed. Remaining layers for still-pending mutations are re-applied on top of the new server results (they are replayed, not merged).",
              nodes: ['ws', 'srv', 'ui'],
              edges: ['ws-srv', 'srv-ui']
            },
            {
              title: 'If it failed',
              text: 'If the mutation throws, its layer is simply dropped and the UI reverts to server truth. There is no manual rollback code.',
              nodes: ['opt', 'ui']
            }
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Optimistic update rules',
          text: 'The callback must be pure and fast, must not mutate objects returned by `getQuery` in place (create new arrays/objects), and should handle `undefined` (query not loaded). It may run multiple times as layers are replayed.'
        }
      ]
    },
    {
      id: 'auth-reconnect',
      title: 'Reconnects and auth',
      blocks: [
        {
          type: 'p',
          text: '**Reconnect:** the WebSocket manager reconnects with exponential backoff. On reconnect it sends`Connect` (with session id and `maxObservedTimestamp`), re-sends the full current query set as one`ModifyQuerySet`, re-sends `Authenticate`, and replays un-acknowledged mutations in order. The server recomputes results at a ts no earlier than what the client already saw, so the UI never goes back in time.`useConvexConnectionState` / `client.connectionState()` expose this to your UI.'
        },
        {
          type: 'p',
          text: '**Auth:** the client fetches a JWT from your provider (Clerk, Auth0, Convex Auth…) and sends`Authenticate`. That bumps the `identity` component of the StateVersion, and the server re-evaluates every query under the new identity (results depend on `context.auth`). Before the token expires, the client fetches a fresh one and re-authenticates without dropping subscriptions; if the server rejects it you get `AuthError`.'
        },
        {
          type: 'code',
          title: 'Auth-dependent query',
          lang: 'ts',
          code: 'export const myTasks = query({\n  args: {},\n  handler: async (context) => {\n    const identity = await context.auth.getUserIdentity(); // from the JWT, not a db read\n    if (!identity) return [];\n    return context.db\n      .query("tasks")\n      .withIndex("by_owner", (range) => range.eq("owner", identity.tokenIdentifier))\n      .collect();\n  },\n});\n// The cache key includes identity, so two users never share a result.'
        }
      ]
    },
    {
      id: 'hooks',
      title: 'Client APIs you must know cold',
      blocks: [
        {
          type: 'compare',
          head: ['API', 'What it does', 'Under the hood'],
          rows: [
            [
              '`useQuery(fn, args)`',
              'Reactive result; undefined while loading; throws on error (use an error boundary)',
              'Add to query set; listener on queryId'
            ],
            ['`useQuery(fn, "skip")`', "Don't subscribe (e.g. args not ready yet)", 'No query set entry'],
            [
              '`useMutation(fn)`',
              'Returns a stable function → Promise',
              'Mutation message, requestId, read-your-writes wait'
            ],
            ['`useAction(fn)`', 'Call an action (no read-your-writes wait, not reactive)', 'Action message'],
            [
              '`usePaginatedQuery(fn, args, {initialNumItems})`',
              'results, status, loadMore(n)',
              'One subscription per page; each page is reactive; page boundaries pinned by cursors'
            ],
            ['`useQueries`', 'Dynamic number of subscriptions', 'Multiple queryIds'],
            [
              '`ConvexHttpClient`',
              'Plain HTTP query/mutation/action (scripts, servers)',
              'POST /api/query etc; not reactive'
            ],
            [
              '`preloadQuery` / `usePreloadedQuery`',
              'Server-side rendering in Next.js: fetch on server, hydrate & subscribe on client',
              'HTTP fetch at a ts, then WebSocket subscription'
            ],
            ['`fetchQuery` / `fetchMutation`', 'One-shot calls from server components / route handlers', 'HTTP']
          ]
        },
        {
          type: 'code',
          title: 'Pagination is reactive too',
          lang: 'ts',
          code: 'export const list = query({\n  args: { channel: v.id("channels"), paginationOpts: paginationOptsValidator },\n  handler: (context, input) =>\n    context.db\n      .query("messages")\n      .withIndex("by_channel", (range) => range.eq("channel", input.channel))\n      .order("desc")\n      .paginate(input.paginationOpts), // { page, isDone, continueCursor }\n});\n\n// client\nconst { results: messages, status, loadMore } = usePaginatedQuery(\n  api.messages.list, { channel }, { initialNumItems: 25 },\n);',
          note: 'Each loaded page is its own subscription over a fixed index interval (start cursor → end cursor). New items inserted inside a loaded page appear in that page, so pages can grow; boundaries don’t shift.'
        }
      ]
    },
    {
      id: 'why-no-cache',
      title: 'Why you never write cache invalidation again',
      blocks: [
        {
          type: 'p',
          text: 'Put together, the guarantees remove whole categories of client code:'
        },
        {
          type: 'list',
          items: [
            'No `invalidateQueries`: the server knows which results changed because it knows their read sets.',
            'No stale-while-revalidate tuning: there is no TTL — a result is valid until a write overlaps it.',
            'No manual websocket channels / pub-sub topics for realtime features: every query is already live.',
            'No “refetch after mutate”: read-your-writes is built in.',
            'No torn UI across components: all queries at one ts.'
          ]
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'The cost model',
          text: 'Reactivity is not free: every subscription whose read set is hit costs a re-execution. Keep read sets narrow (indexes,`take`, pagination), avoid reading volatile docs (like a global “lastSeen” field) in widely-used queries, and split rapidly-changing data (presence, typing indicators) into their own tables.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'Why does every update the server pushes name both the version it starts from and the version it ends at?',
          options: [
            'For compression',
            'So the client can verify the diff applies to exactly the state it has, keeping its view consistent',
            'To let the client reorder transitions',
            'For logging only'
          ],
          answer: 1,
          explain:
            "Updates are diffs. A diff is only meaningful relative to a base state. Matching the starting version to the client's current version ensures the client moves atomically from one consistent snapshot (query set + identity + timestamp) to the next.",
          conceptId: 'query-subscription'
        },
        {
          type: 'check',
          q: "A dashboard subscribes to a query that scans the whole projects table and keeps only projects led by the viewer. A colleague creates a project that they lead. What happens to the dashboard's subscription?",
          options: [
            'Nothing — the filter excludes it',
            "A's query is invalidated and re-run, because its read set is the whole tasks table",
            'The client filters it locally',
            'The insert is rejected'
          ],
          answer: 1,
          explain:
            "filter() runs after the scan; the read set covers the entire table. Any write to projects invalidates the subscription. The result is unchanged, but you pay for the re-run. Use an index on the lead field so unrelated writes don't touch your range.",
          conceptId: 'query-subscription'
        },
        {
          type: 'check',
          q: 'A mutation commits at timestamp 1500 and its reply reaches the client, but the newest update the client has applied is at 1470. What does the client do?',
          options: [
            'Resolve the promise immediately',
            'Hold the promise until an update at 1500 or later is applied, then resolve',
            'Refetch all queries via HTTP',
            'Drop the reply'
          ],
          answer: 1,
          explain:
            "Resolving early would let code after `await` observe query results that don't include its own write. The client waits until its synced view has caught up to the mutation's commit ts.",
          conceptId: 'consistent-transition'
        },
        {
          type: 'check',
          q: "Two optimistic mutations are pending. The first one's server result arrives. What happens to the second one's optimistic layer?",
          options: [
            'It is discarded',
            'It is re-run on top of the new server state',
            'It is merged with a three-way diff',
            'It is committed locally'
          ],
          answer: 1,
          explain:
            'Optimistic updates are functions, not snapshots. Pending layers are replayed in order on top of the latest authoritative results until their own mutations are reflected.',
          conceptId: 'consistent-transition'
        },
        {
          type: 'check',
          q: 'A nightly script on another server needs one query result and no live updates. Which client fits?',
          options: [
            'The React client, always in production',
            'The HTTP client: stateless, one-off calls, no live updates',
            'The React client, because it supports optimistic updates',
            'The React client, because it keeps queries consistent'
          ],
          answer: 1,
          explain:
            'The HTTP client is stateless request/response: no WebSocket, no subscriptions, no transitions. Use it outside interactive UIs.',
          conceptId: 'local-prediction'
        },
        {
          type: 'check',
          q: "A query reads the current user doc, which also stores lastActiveAt updated every 10s by a heartbeat. 50 queries on the page read that user doc. What's the issue?",
          options: [
            'None, Convex caches it',
            'Every heartbeat invalidates all 50 queries for that user, re-running them every 10s',
            'The heartbeat will conflict and fail',
            "Queries can't read user docs"
          ],
          answer: 1,
          explain:
            "Any write to the user doc overlaps every read set that includes it. Move volatile fields (presence/heartbeat) to a separate table so unrelated queries aren't invalidated.",
          conceptId: 'local-prediction'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['query-subscription', 'consistent-transition', 'local-prediction'],
  glossary: [
    {
      id: 'rest',
      term: 'REST',
      definition:
        'A style of web interface where the client asks for data with plain HTTP requests, one request per answer.'
    }
  ]
};
