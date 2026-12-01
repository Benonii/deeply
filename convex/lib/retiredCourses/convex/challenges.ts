import type { Challenge } from '../../courseSchema';

export const convexChallenges: Challenge[] = [
  {
    id: 'mm-1',
    topic: 'Mental model',
    difficulty: 1,
    type: 'mcq',
    q: 'Which description is most accurate?',
    options: [
      'A hosted Postgres with a REST layer and a websocket add-on',
      'A transactional document database whose TypeScript server functions run inside the database, with query results pushed reactively to clients',
      'A client-side cache (like React Query) that syncs to any backend',
      'A serverless functions platform that you connect to your own database'
    ],
    answer: 1,
    explain:
      'Convex is the database and the function runtime in one backend. Queries and mutations run next to the data inside transactions; the backend tracks what each query read and pushes new results over a WebSocket when that data changes.',
    conceptId: 'reactive-query'
  },
  {
    id: 'mm-2',
    topic: 'Mental model',
    difficulty: 1,
    type: 'mcq',
    q: 'Where does the code inside `export const list = query({...})` execute?',
    options: [
      'In the browser, against a local replica',
      'In a Node.js server you deploy',
      'In the Convex backend, in a V8 isolate co-located with the database',
      'In a Postgres stored procedure'
    ],
    answer: 2,
    explain:
      "Queries and mutations run in the Convex backend's own V8-based JavaScript runtime, right next to the database. That is why many small `context.db` calls are cheap — there is no network hop per read.",
    conceptId: 'reactive-query'
  },
  {
    id: 'mm-3',
    topic: 'Mental model',
    difficulty: 2,
    type: 'mcq',
    q: "Why don't you write cache invalidation logic in a Convex app?",
    options: [
      'Convex polls every query every second',
      "Convex records each query's read set and reruns only the queries whose read sets overlap a committed write",
      'Convex invalidates all queries for a table whenever the table changes',
      'Convex never caches query results'
    ],
    answer: 1,
    explain:
      'Every query execution records the index ranges it read. On every commit, the subscription manager intersects the write set with live read sets and reruns only the overlapping queries. Invalidation is precise and automatic.',
    conceptId: 'reactive-query'
  },
  {
    id: 'mm-4',
    topic: 'Mental model',
    difficulty: 2,
    type: 'mcq',
    q: 'Put the lifecycle of a reactive query in order.',
    options: [
      'Component calls useQuery(api.messages.list, { channel }) → Client adds the query to its query set and sends ModifyQuerySet over the WebSocket → Server runs the query at a snapshot timestamp and records its read set → Server sends a Transition containing the result; component renders → A mutation commits a write that overlaps the read set → Subscription is invalidated; query reruns and a new Transition is pushed',
      'Server runs the query at a snapshot timestamp and records its read set → Component calls useQuery(api.messages.list, { channel }) → Client adds the query to its query set and sends ModifyQuerySet over the WebSocket → Server sends a Transition containing the result; component renders → A mutation commits a write that overlaps the read set → Subscription is invalidated; query reruns and a new Transition is pushed',
      'A mutation commits a write that overlaps the read set → Component calls useQuery(api.messages.list, { channel }) → Client adds the query to its query set and sends ModifyQuerySet over the WebSocket → Server runs the query at a snapshot timestamp and records its read set → Server sends a Transition containing the result; component renders → Subscription is invalidated; query reruns and a new Transition is pushed',
      'Subscription is invalidated; query reruns and a new Transition is pushed → A mutation commits a write that overlaps the read set → Server sends a Transition containing the result; component renders → Server runs the query at a snapshot timestamp and records its read set → Client adds the query to its query set and sends ModifyQuerySet over the WebSocket → Component calls useQuery(api.messages.list, { channel })'
    ],
    answer: 0,
    explain:
      'Subscribe → execute at a timestamp with read set → push → (some later write overlaps) → invalidate → rerun → push again. The client never asks "is this stale?" — the server tells it.',
    conceptId: 'reactive-query'
  },
  {
    id: 'mm-5',
    topic: 'Mental model',
    difficulty: 1,
    type: 'mcq',
    q: 'Which pairing is correct?',
    options: [
      'query: read-only, reactive, deterministic · mutation: transactional read/write · action: arbitrary side effects, not transactional',
      'query: can write if small · mutation: can call fetch · action: transactional',
      'query: runs on the client · mutation: runs on the server · action: runs on the edge',
      'All three are transactional; they differ only in timeout'
    ],
    answer: 0,
    explain:
      'Queries read and are cached/reactive; mutations are serializable transactions; actions can talk to the outside world (fetch, SDKs, Node) but are not transactions — they read/write the database only by calling queries/mutations.',
    conceptId: 'reactive-query'
  },
  {
    id: 'fn-1',
    topic: 'Functions',
    difficulty: 1,
    type: 'mcq',
    q: 'Which Convex function type may call `fetch()` to a third-party API?',
    options: ['query', 'mutation', 'action', 'all of them'],
    answer: 2,
    explain:
      'Queries and mutations must be deterministic so they can be cached and retried; network calls would break that. Actions are where side effects live.',
    conceptId: 'function-kinds'
  },
  {
    id: 'fn-2',
    topic: 'Functions',
    difficulty: 2,
    type: 'predict',
    q: 'A component subscribes to this query. 10 minutes pass with no writes to `tasks`. What does the UI show?',
    code: 'export const overdue = query({\n  handler: async (context) => {\n    const now = Date.now();\n    const tasks = await context.db.query("tasks").collect();\n    return tasks.filter((t) => t.dueAt < now);\n  },\n});',
    options: [
      'The list updates every minute as tasks become overdue',
      'The result stays as it was; queries only rerun when data in their read set changes, and time passing is not a write',
      'It throws because Date.now() is banned in queries',
      'It updates on every render because Date.now() disables caching'
    ],
    answer: 1,
    explain:
      'Date.now() inside a function is fixed for that execution, and time is not part of the read set. Pass a coarse time (e.g. rounded to the minute) as an argument from the client, or store status flags updated by a scheduled function.',
    conceptId: 'function-kinds'
  },
  {
    id: 'fn-3',
    topic: 'Functions',
    difficulty: 1,
    type: 'bug',
    q: 'What is wrong with this action?',
    code: 'export const importUser = action({\n  args: { url: v.string() },\n  handler: async (context, { url }) => {\n    const res = await fetch(url);\n    const user = await res.json();\n    await context.db.insert("users", user);\n  },\n});',
    options: [
      'fetch is not available in actions',
      'Actions have no context.db — writes must go through context.runMutation(internal.users.insert, ...)',
      'args must use v.url()',
      'Actions cannot be async'
    ],
    answer: 1,
    explain:
      "Actions aren't transactions, so they get no direct database handle. They call context.runQuery / context.runMutation (usually internal functions), each of which is its own transaction.",
    conceptId: 'function-kinds'
  },
  {
    id: 'fn-4',
    topic: 'Functions',
    difficulty: 2,
    type: 'predict',
    q: 'The second runMutation throws. What is the state of the database?',
    code: 'export const checkout = action({\n  handler: async (context, { orderId }) => {\n    await context.runMutation(internal.orders.markPaid, { orderId });\n    await context.runMutation(internal.inventory.decrement, { orderId }); // throws\n  },\n});',
    options: [
      'Nothing changed — the action is rolled back as a unit',
      'The order is marked paid; inventory is not decremented. Each runMutation is its own transaction.',
      'Both changes are applied because the action caught the error',
      'Convex retries the whole action automatically until it succeeds'
    ],
    answer: 1,
    explain:
      'Actions are not atomic. If two writes must succeed together, do them in ONE mutation. Use actions only for the external part, and call a single mutation with the result.',
    conceptId: 'function-kinds'
  },
  {
    id: 'fn-5',
    topic: 'Functions',
    difficulty: 1,
    type: 'mcq',
    q: 'What does `internalMutation` change compared to `mutation`?',
    options: [
      'It runs faster because it skips validation',
      'It cannot be called from clients — only from other functions (context.run*), the scheduler, crons, or the CLI/dashboard',
      'It runs in Node.js instead of V8',
      'It is not transactional'
    ],
    answer: 1,
    explain:
      'Internal functions are referenced via `internal.*` instead of `api.*` and are not exposed to the public API. Use them for anything a client must not trigger directly.',
    conceptId: 'function-kinds'
  },
  {
    id: 'fn-6',
    topic: 'Functions',
    difficulty: 2,
    type: 'mcq',
    q: 'What does putting `"use node";` at the top of a file in convex/ do?',
    options: [
      'Runs every function in the file in Node.js, including queries',
      "Makes the file's actions run in a Node.js runtime (npm packages needing Node APIs work); the file may only define actions",
      'Enables CommonJS imports in queries',
      'Nothing — it is ignored'
    ],
    answer: 1,
    explain:
      'The default runtime is Convex\'s V8 isolate runtime (fast cold starts, web-standard APIs). "use node" opts a file\'s actions into Node.js. Queries and mutations always run in the Convex runtime, so they cannot live in a "use node" file.',
    conceptId: 'function-kinds'
  },
  {
    id: 'fn-7',
    topic: 'Functions',
    difficulty: 2,
    type: 'mcq',
    q: 'What happens with `Math.random()` inside a mutation?',
    options: [
      'It throws — randomness is forbidden',
      'It works; the runtime controls the seed so the function remains deterministic for the execution',
      'It returns 0 always',
      'It makes the mutation non-retryable'
    ],
    answer: 1,
    explain:
      "Convex's runtime makes Math.random and Date.now safe by controlling them per execution, preserving determinism. True external nondeterminism (network, real clocks) is what is disallowed.",
    conceptId: 'function-kinds'
  },
  {
    id: 'db-1',
    topic: 'Database & indexes',
    difficulty: 1,
    type: 'mcq',
    q: 'What does `.filter()` on a Convex query do for performance?',
    options: [
      'Uses an index automatically if one matches',
      'Nothing different from withIndex',
      'Reads every document in the range being scanned and discards non-matching ones — it does not narrow the scan',
      'Pushes the filter into SQL WHERE'
    ],
    answer: 2,
    explain:
      'There is no query planner. Only withIndex (or search indexes) narrows what is read. filter() is convenient for small tables or after an index has narrowed the range.',
    conceptId: 'document-tables'
  },
  {
    id: 'db-2',
    topic: 'Database & indexes',
    difficulty: 2,
    type: 'bug',
    q: 'Schema: `.index("by_team_status", ["team", "status"])`. What is the bug?',
    code: 'const done = await context.db\n  .query("tasks")\n  .withIndex("by_team_status", (range) => range.eq("status", "done"))\n  .collect();',
    options: [
      'collect() should be take()',
      'Index ranges must constrain fields in index order; you cannot eq("status") without first eq("team")',
      'withIndex needs an order("desc")',
      'Nothing — Convex reorders the fields'
    ],
    answer: 1,
    explain:
      'An index is a sorted list of [team, status, _creationTime]. A valid range is equality on a prefix, then optionally a bound on the next field. For "all done tasks" you need an index starting with status.',
    conceptId: 'document-tables'
  },
  {
    id: 'db-3',
    topic: 'Database & indexes',
    difficulty: 2,
    type: 'mcq',
    q: 'What does Convex implicitly append to every index you define?',
    options: [
      'Nothing',
      '_creationTime (with _id as the final tiebreaker)',
      'A hash of the document',
      'The table name'
    ],
    answer: 1,
    explain:
      'Every index is ordered by your fields, then _creationTime. That is why results within an equal prefix come back in creation order, and why order("desc") gives "newest first".',
    conceptId: 'document-tables'
  },
  {
    id: 'db-4',
    topic: 'Database & indexes',
    difficulty: 1,
    type: 'mcq',
    q: 'Which is true about `_id`?',
    options: [
      'You choose it on insert',
      'It is an auto-increment integer',
      'It is generated by Convex, encodes which table it belongs to, and v.id("table") validates it',
      'It is a UUID v4 you can generate client-side'
    ],
    answer: 2,
    explain:
      'IDs are opaque strings created by Convex. Because the table is encoded, context.db.get(id) knows where to look, and v.id("tasks") rejects IDs from other tables.',
    conceptId: 'document-tables'
  },
  {
    id: 'db-5',
    topic: 'Database & indexes',
    difficulty: 2,
    type: 'predict',
    q: 'You change `age: v.optional(v.number())` to `age: v.number()` while 500 docs lack `age`. You run `npx convex dev`. What happens?',
    options: [
      'Push succeeds; old docs get age = 0',
      'Push succeeds; old docs are deleted',
      'Push fails with a schema validation error; nothing changes until data matches',
      'Push succeeds; validation only applies to new writes'
    ],
    answer: 2,
    explain:
      'Convex validates existing documents against a new schema before accepting it. Migrate in steps: keep the field optional, backfill, then tighten the schema.',
    conceptId: 'document-tables'
  },
  {
    id: 'db-6',
    topic: 'Database & indexes',
    difficulty: 2,
    type: 'mcq',
    q: 'How do you "join" users onto messages in Convex?',
    options: [
      'Use context.db.join()',
      'In the query function: load messages via an index, then context.db.get(m.authorId) for each — cheap because code runs next to the data, and every read is tracked for reactivity',
      'Denormalize everything; joins are impossible',
      'Write SQL in a raw query'
    ],
    answer: 1,
    explain:
      'Joins are just code. Promise.all over context.db.get calls is the idiomatic pattern. Each get adds a point read to the read set, so the result rerenders if a user renames themselves.',
    conceptId: 'document-tables'
  },
  {
    id: 'db-7',
    topic: 'Database & indexes',
    difficulty: 3,
    type: 'mcq',
    q: 'With usePaginatedQuery, a new item is inserted into the middle of page 1 after page 2 is loaded. What happens?',
    options: [
      'Page 2 shifts by one item and one item appears twice',
      'Page 1 grows by one item; page boundaries are pinned by cursors, so no gaps or duplicates',
      'Nothing until you refresh',
      'All pages are refetched from scratch with offsets'
    ],
    answer: 1,
    explain:
      'Each loaded page is a reactive query over a fixed index range (between cursors). Once its end cursor is fixed, inserts land inside the correct page instead of shifting items across page boundaries.',
    conceptId: 'document-tables'
  },
  {
    id: 'db-8',
    topic: 'Database & indexes',
    difficulty: 2,
    type: 'predict',
    q: 'A query calls `context.db.query("events").collect()` on a table with 2 million documents. What happens?',
    options: [
      'Returns all 2M docs, just slowly',
      'Convex streams them in pages automatically',
      'The function fails once it exceeds per-transaction read limits',
      'Convex returns the first 1000 silently'
    ],
    answer: 2,
    explain:
      'Transactions have read limits (documents scanned and bytes read). Unbounded collect() is a scaling bug: use an index range, .take(n), pagination, or a precomputed aggregate.',
    conceptId: 'document-tables'
  },
  {
    id: 'tx-1',
    topic: 'Transactions & OCC',
    difficulty: 1,
    type: 'mcq',
    q: 'What isolation do Convex mutations get?',
    options: [
      'Read committed',
      'Snapshot isolation only',
      'Serializable — as if mutations ran one at a time',
      'None; last write wins'
    ],
    answer: 2,
    explain:
      'Convex mutations are serializable (and the ordering respects real time). You get it with no locks and no isolation-level knobs, via OCC.',
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'tx-2',
    topic: 'Transactions & OCC',
    difficulty: 2,
    type: 'predict',
    q: 'Two clients call this at the exact same moment with count = 0. Final count?',
    code: 'export const inc = mutation({\n  handler: async (context) => {\n    const c = (await context.db.query("counter").first())!;\n    await context.db.patch(c._id, { n: c.n + 1 });\n  },\n});',
    options: [
      '1 — one update is lost',
      '2 — the committer detects the conflict and retries one mutation',
      'Either 1 or 2 depending on timing',
      'An error is thrown to one client'
    ],
    answer: 1,
    explain:
      "Both read n = 0 at their snapshot. The first commits n = 1. The second's read set contains the counter, which was written after its snapshot — conflict. It is re-executed transparently, reads 1, writes 2.",
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'tx-3',
    topic: 'Transactions & OCC',
    difficulty: 2,
    type: 'mcq',
    q: 'A query uses withIndex("by_channel", eq channel "general") then .filter(author == "ada"). What is its read set?',
    options: [
      'Only the docs by ada that were returned',
      'The whole index range channel == "general" — every doc scanned, including those filtered out',
      'The entire messages table',
      'Nothing; queries have no read sets'
    ],
    answer: 1,
    explain:
      'Read sets are recorded at the index-range level, for what was scanned. A new message in general by anyone overlaps it and causes a rerun, even if filter() discards it.',
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'tx-4',
    topic: 'Transactions & OCC',
    difficulty: 2,
    type: 'mcq',
    q: 'Why must mutations be deterministic?',
    options: [
      'For TypeScript type inference',
      'Because OCC may re-execute them from scratch after a conflict — a retry must be safe and produce no external side effects',
      'To make them run on the client',
      'Because V8 cannot run nondeterministic code'
    ],
    answer: 1,
    explain:
      'A conflicting mutation is simply run again against a newer snapshot. That is only correct if running it has no effects outside the transaction. (Queries need determinism for caching too.)',
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'tx-5',
    topic: 'Transactions & OCC',
    difficulty: 2,
    type: 'predict',
    q: 'What happens?',
    code: 'export const signup = mutation({\n  handler: async (context, { email }) => {\n    await context.db.insert("users", { email });\n    await context.scheduler.runAfter(0, internal.emails.welcome, { email });\n    throw new Error("oops");\n  },\n});',
    options: [
      'User inserted, email sent',
      'User not inserted, but email sent',
      'Nothing persists and no email is scheduled — scheduling from a mutation is part of the transaction',
      'Email sent twice due to retry'
    ],
    answer: 2,
    explain:
      'Scheduled functions are written to a system table in the same transaction. Throwing rolls everything back, including the schedule — exactly the atomicity you want.',
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'tx-6',
    topic: 'Transactions & OCC',
    difficulty: 3,
    type: 'mcq',
    q: 'A global "likes" counter doc is patched by 2,000 mutations/second. What will you observe and how do you fix it?',
    options: [
      'Nothing — Convex locks rows',
      'Many OCC conflicts and retries (high latency, possible failures); shard the counter across N docs or use an aggregate component',
      'Writes are silently dropped',
      'Convex auto-shards the document'
    ],
    answer: 1,
    explain:
      'Every increment reads and writes the same doc, so concurrent ones conflict. Spread writes (sharded counter), batch them, or use a purpose-built component (e.g. @convex-dev/sharded-counter, aggregate).',
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'tx-7',
    topic: 'Transactions & OCC',
    difficulty: 3,
    type: 'mcq',
    q: 'Order the steps of a mutation commit.',
    options: [
      'Mutation begins at a snapshot timestamp → Reads are served from the snapshot and recorded as a read set; writes are buffered → Handler returns; the transaction (read set + write set) is sent to the committer → Committer checks commits after the snapshot ts for writes that overlap the read set → No conflict: assign a commit ts, persist to the log, publish to subscriptions',
      'Reads are served from the snapshot and recorded as a read set; writes are buffered → Committer checks commits after the snapshot ts for writes that overlap the read set → No conflict: assign a commit ts, persist to the log, publish to subscriptions → Mutation begins at a snapshot timestamp → Handler returns; the transaction (read set + write set) is sent to the committer',
      'Committer checks commits after the snapshot ts for writes that overlap the read set → Reads are served from the snapshot and recorded as a read set; writes are buffered → Handler returns; the transaction (read set + write set) is sent to the committer → Mutation begins at a snapshot timestamp → No conflict: assign a commit ts, persist to the log, publish to subscriptions',
      'No conflict: assign a commit ts, persist to the log, publish to subscriptions → Committer checks commits after the snapshot ts for writes that overlap the read set → Handler returns; the transaction (read set + write set) is sent to the committer → Reads are served from the snapshot and recorded as a read set; writes are buffered → Mutation begins at a snapshot timestamp'
    ],
    answer: 0,
    explain:
      'Classic OCC: execute optimistically against a snapshot, validate at commit time, then persist and fan out. On conflict the mutation is re-run from step 1.',
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'sy-1',
    topic: 'Sync engine',
    difficulty: 1,
    type: 'mcq',
    q: 'How does the Convex React client talk to the backend?',
    options: [
      'One HTTP request per query, polling',
      'Server-sent events per query',
      'A single WebSocket per client multiplexing all queries, mutations, actions and auth',
      'GraphQL subscriptions'
    ],
    answer: 2,
    explain:
      'One persistent WebSocket carries everything. (ConvexHttpClient exists for non-reactive server/script use.)',
    conceptId: 'query-subscription'
  },
  {
    id: 'sy-2',
    topic: 'Sync engine',
    difficulty: 2,
    type: 'mcq',
    q: 'A page has two queries: unreadCount and messageList. A new message arrives. Which is guaranteed?',
    options: [
      'unreadCount may update before messageList — they are independent',
      'Both are updated in the same Transition, reflecting the same database timestamp; you never see one without the other',
      'Only the query that was subscribed first updates',
      'Neither updates until refresh'
    ],
    answer: 1,
    explain:
      "The client's whole query set advances together from one timestamp to the next. All results the client sees are a consistent snapshot of the database.",
    conceptId: 'query-subscription'
  },
  {
    id: 'sy-3',
    topic: 'Sync engine',
    difficulty: 3,
    type: 'mcq',
    q: 'With ConvexReactClient, when does `await sendMessage(...)` resolve?',
    options: [
      'As soon as the request is written to the socket',
      'When the server commits, before queries update',
      'After the server commits AND the client has received query results at or after the commit timestamp — so subscribed queries already reflect the write',
      'After all clients have received the update'
    ],
    answer: 2,
    explain:
      "The client holds the mutation result until a Transition reaches the mutation's commit ts. That gives read-your-own-writes: after await, your UI already shows the change.",
    conceptId: 'query-subscription'
  },
  {
    id: 'sy-4',
    topic: 'Sync engine',
    difficulty: 2,
    type: 'mcq',
    q: 'When is an optimistic update discarded?',
    options: [
      'After a fixed 5s timeout',
      'When the mutation is sent',
      'When the server state that includes the mutation arrives (or the mutation fails, which rolls it back)',
      'Never; it becomes the real data'
    ],
    answer: 2,
    explain:
      'Optimistic updates are local edits to cached query results. They are replayed on top of each new server snapshot until the snapshot includes the real write, then dropped — no flicker.',
    conceptId: 'query-subscription'
  },
  {
    id: 'sy-5',
    topic: 'Sync engine',
    difficulty: 3,
    type: 'mcq',
    q: "Order: how a write reaches other users' screens.",
    options: [
      "Mutation commits writes at timestamp T → Subscription manager intersects the write set with all live read sets → Overlapping queries rerun at T (others keep cached results) → Each affected connection's sync worker builds a Transition ending at T → Clients apply all query updates atomically and React re-renders",
      "Subscription manager intersects the write set with all live read sets → Each affected connection's sync worker builds a Transition ending at T → Clients apply all query updates atomically and React re-renders → Mutation commits writes at timestamp T → Overlapping queries rerun at T (others keep cached results)",
      "Each affected connection's sync worker builds a Transition ending at T → Subscription manager intersects the write set with all live read sets → Overlapping queries rerun at T (others keep cached results) → Mutation commits writes at timestamp T → Clients apply all query updates atomically and React re-renders",
      "Clients apply all query updates atomically and React re-renders → Each affected connection's sync worker builds a Transition ending at T → Overlapping queries rerun at T (others keep cached results) → Subscription manager intersects the write set with all live read sets → Mutation commits writes at timestamp T"
    ],
    answer: 0,
    explain: 'Commit → match → rerun → push → apply. Only affected subscriptions do work.',
    conceptId: 'query-subscription'
  },
  {
    id: 'sy-6',
    topic: 'Sync engine',
    difficulty: 2,
    type: 'mcq',
    q: 'A phone loses connection for 30 seconds, then reconnects. What does the client do?',
    options: [
      'Shows an error until reload',
      'Opens a new WebSocket and re-sends its full query set (and auth); the server reruns the queries and sends fresh results',
      'Replays all missed Transitions from a server-side queue',
      'Falls back to polling permanently'
    ],
    answer: 1,
    explain:
      'Query subscriptions are client-held state; on reconnect the client re-establishes them and receives a fresh consistent snapshot. It does not need every intermediate change, just the latest state.',
    conceptId: 'query-subscription'
  },
  {
    id: 'sy-7',
    topic: 'Sync engine',
    difficulty: 3,
    type: 'mcq',
    q: 'Two users run api.posts.list({ page: "home" }). The query never calls context.auth. What can Convex do?',
    options: [
      'Must execute separately for each user',
      'Can serve both from the same cached result, because the result depends only on function + args (+ the data in the read set)',
      'Caching is only client-side',
      'Merge their WebSockets'
    ],
    answer: 1,
    explain:
      'Query results are cached keyed by function and arguments (and identity when auth is used). Deterministic queries make this safe. Calling context.auth makes the result identity-specific.',
    conceptId: 'query-subscription'
  },
  {
    id: 'in-1',
    topic: 'Backend internals',
    difficulty: 1,
    type: 'mcq',
    q: 'What is the Convex backend primarily written in?',
    options: ['Go', 'Rust, embedding V8 to run your JavaScript/TypeScript', 'Elixir', 'Node.js'],
    answer: 1,
    explain:
      'The open-source convex-backend is a Rust codebase. Your functions run in V8 isolates driven from Rust; Node actions run in a separate Node.js environment.',
    conceptId: 'isolate-runtime'
  },
  {
    id: 'in-2',
    topic: 'Backend internals',
    difficulty: 2,
    type: 'mcq',
    q: 'Self-hosted Convex stores its data in…',
    options: ['Only in memory', 'SQLite by default, or Postgres/MySQL', 'MongoDB', 'Redis'],
    answer: 1,
    explain:
      'Convex implements its own transactional document layer (log, MVCC, indexes, read sets) on top of a pluggable persistence layer. Self-hosting defaults to SQLite; Postgres or MySQL are supported for production.',
    conceptId: 'isolate-runtime'
  },
  {
    id: 'in-3',
    topic: 'Backend internals',
    difficulty: 3,
    type: 'mcq',
    q: 'How can a query read a consistent snapshot while writes keep committing?',
    options: [
      'It takes a table lock',
      'Documents and index entries are versioned by commit timestamp (MVCC); a read at ts T sees the latest version ≤ T',
      'It copies the table first',
      'It retries until no writes happen'
    ],
    answer: 1,
    explain:
      'Every commit appends new versions at a monotonically increasing timestamp. Readers pick a ts and read "as of" it, so readers never block writers and vice versa.',
    conceptId: 'isolate-runtime'
  },
  {
    id: 'in-4',
    topic: 'Backend internals',
    difficulty: 2,
    type: 'mcq',
    q: 'Which is true of Convex full-text search indexes?',
    options: [
      'Queries against them are not reactive',
      'They are reactive and transactional like other queries, and can have filter fields for equality pre-filtering',
      'They require Elasticsearch',
      'They can only be used from actions'
    ],
    answer: 1,
    explain:
      'withSearchIndex queries run inside queries, participate in subscriptions, and see consistent data. (Vector search, by contrast, is called from actions.)',
    conceptId: 'isolate-runtime'
  },
  {
    id: 'in-5',
    topic: 'Backend internals',
    difficulty: 3,
    type: 'mcq',
    q: 'Why does a deployment funnel commits through one committer?',
    options: [
      'Cost savings',
      'It defines a single total order of commit timestamps, which makes OCC validation, the write log and subscription fan-out simple and serializable',
      'JavaScript is single-threaded',
      'It is a temporary limitation with no benefit'
    ],
    answer: 1,
    explain:
      'A single serialization point assigns monotonically increasing timestamps. Validation is "did anything after my snapshot touch my read set?", and subscribers consume one ordered log.',
    conceptId: 'isolate-runtime'
  },
  {
    id: 'pf-1',
    topic: 'Platform features',
    difficulty: 2,
    type: 'mcq',
    q: 'Which execution guarantees does the scheduler provide?',
    options: [
      'Both mutations and actions: exactly once',
      'Scheduled mutations: exactly once · scheduled actions: at most once (not automatically retried)',
      'Both: at least once',
      'No guarantees'
    ],
    answer: 1,
    explain:
      'Mutations are transactional and safe to retry, so Convex can guarantee exactly-once. Actions may have side effects, so they run at most once; make them idempotent and handle retries yourself if needed.',
    conceptId: 'durable-scheduling'
  },
  {
    id: 'pf-2',
    topic: 'Platform features',
    difficulty: 1,
    type: 'mcq',
    q: 'Order the standard upload flow.',
    options: [
      'Client calls a mutation that returns context.storage.generateUploadUrl() → Client POSTs the file bytes to that URL → Upload response returns a storageId → Client calls a mutation that saves the storageId in a document → Queries use context.storage.getUrl(storageId) to serve it',
      'Client POSTs the file bytes to that URL → Client calls a mutation that saves the storageId in a document → Queries use context.storage.getUrl(storageId) to serve it → Client calls a mutation that returns context.storage.generateUploadUrl() → Upload response returns a storageId',
      'Client calls a mutation that saves the storageId in a document → Client POSTs the file bytes to that URL → Upload response returns a storageId → Client calls a mutation that returns context.storage.generateUploadUrl() → Queries use context.storage.getUrl(storageId) to serve it',
      'Queries use context.storage.getUrl(storageId) to serve it → Client calls a mutation that saves the storageId in a document → Upload response returns a storageId → Client POSTs the file bytes to that URL → Client calls a mutation that returns context.storage.generateUploadUrl()'
    ],
    answer: 0,
    explain: 'Bytes go straight to storage, not through your function. Your database just holds the Id<"_storage">.',
    conceptId: 'durable-scheduling'
  },
  {
    id: 'pf-3',
    topic: 'Platform features',
    difficulty: 2,
    type: 'mcq',
    q: 'How does a Convex function know who the user is?',
    options: [
      'Reads a session cookie',
      'The client sends a JWT (from Clerk, Auth0, Convex Auth, …) over the WebSocket; the backend validates it against providers in auth.config.ts; context.auth.getUserIdentity() returns the identity or null',
      'From the args object',
      'Convex requires its own user table only'
    ],
    answer: 1,
    explain:
      'Convex is an OIDC/JWT consumer. Identity is verified server-side; you still must check it in every public function that needs it.',
    conceptId: 'durable-scheduling'
  },
  {
    id: 'pf-4',
    topic: 'Platform features',
    difficulty: 2,
    type: 'mcq',
    q: 'Where can you call vector search?',
    options: [
      'In queries (reactive)',
      'In actions via context.vectorSearch, then load docs with a query',
      'Only from the client',
      'In mutations'
    ],
    answer: 1,
    explain:
      'context.vectorSearch is available in actions; it returns ids + scores, which you then hydrate with a runQuery.',
    conceptId: 'durable-scheduling'
  },
  {
    id: 'pf-5',
    topic: 'Platform features',
    difficulty: 3,
    type: 'mcq',
    q: 'What is a Convex component?',
    options: [
      'A React component that wraps useQuery',
      'An isolated backend module (own tables, functions, schema) installed into your app; you access its data only through its API and calls stay inside your transactions',
      'A microservice running on separate infrastructure',
      'A UI kit'
    ],
    answer: 1,
    explain:
      "Components (e.g. rate limiter, aggregate, workpool, migrations) are sandboxed: they can't read your tables and you can't read theirs directly. Mutation calls into a component are still part of one transaction.",
    conceptId: 'durable-scheduling'
  },
  {
    id: 'pf-6',
    topic: 'Platform features',
    difficulty: 1,
    type: 'mcq',
    q: 'You need to receive a Stripe webhook. What do you use?',
    options: [
      'A query',
      "An httpAction routed in convex/http.ts, served on your deployment's .convex.site domain",
      'A cron job',
      'A mutation with args: v.any()'
    ],
    answer: 1,
    explain:
      'httpAction handles raw Request → Response (verify signatures there), then calls context.runMutation to record the event.',
    conceptId: 'durable-scheduling'
  },
  {
    id: 'pt-1',
    topic: 'Patterns & security',
    difficulty: 2,
    type: 'bug',
    q: 'What is the security problem?',
    code: 'export const deleteDoc = mutation({\n  handler: async (context, { id }: { id: any }) => {\n    await context.db.delete(id);\n  },\n});',
    options: [
      'delete is not awaited properly',
      'It is a public function with no argument validation and no auth/ownership check: any client can delete any document in any table',
      'mutations cannot delete',
      'id should be a number'
    ],
    answer: 1,
    explain:
      'Every public function is an API endpoint on the internet. Validate args (v.id("docs")), get the identity, and verify ownership before writing. Use internal functions for anything privileged.',
    conceptId: 'public-function-hardening'
  },
  {
    id: 'pt-2',
    topic: 'Patterns & security',
    difficulty: 2,
    type: 'bug',
    q: 'This query gets slower and re-runs too often as the app grows. Why?',
    code: 'export const forChannel = query({\n  args: { channel: v.string() },\n  handler: (context, { channel }) =>\n    context.db.query("messages")\n      .filter((filter) => filter.eq(filter.field("channel"), channel))\n      .collect(),\n});',
    options: [
      'collect() is deprecated',
      "filter scans the whole table: cost grows with ALL messages, and since the read set is the whole table, every new message in any channel reruns every channel's subscription",
      'channel should be v.id',
      'Nothing is wrong'
    ],
    answer: 1,
    explain:
      'Add .index("by_channel", ["channel"]) and use withIndex. Cost becomes proportional to that channel, and the read set shrinks to that channel\'s range.',
    conceptId: 'public-function-hardening'
  },
  {
    id: 'pt-3',
    topic: 'Patterns & security',
    difficulty: 1,
    type: 'mcq',
    q: 'What is the standard way to unit-test Convex functions?',
    options: [
      'Only manual testing in the dashboard',
      'convex-test with Vitest: an in-memory mock backend that runs your functions with your schema',
      'Jest snapshot of _generated',
      'Deploy to prod and watch logs'
    ],
    answer: 1,
    explain:
      'convex-test lets you call t.query / t.mutation / t.action against a fake backend, including scheduled functions and auth identities.',
    conceptId: 'public-function-hardening'
  },
  {
    id: 'pt-4',
    topic: 'Patterns & security',
    difficulty: 3,
    type: 'mcq',
    q: 'Your teammate puts all permission checks in React (hiding buttons). Why is this insufficient?',
    options: [
      'React is slower',
      'Clients can call any public function directly with any args; authorization must be enforced inside the server function',
      'Convex strips UI checks',
      'It is fine'
    ],
    answer: 1,
    explain:
      'The client is untrusted. A common pattern is custom function wrappers (e.g. convex-helpers customQuery/customMutation) that load the user and enforce rules for every endpoint.',
    conceptId: 'public-function-hardening'
  },
  {
    id: 'boss-1',
    topic: 'Patterns & security',
    difficulty: 3,
    type: 'mcq',
    q: 'A chat app with 500 channels uses `.filter(channel == X)` for messages. Under load, CPU is high and every client re-renders whenever anyone posts in any channel. The root cause and fix?',
    options: [
      'React re-rendering — add React.memo',
      "Read set = whole table, so every insert invalidates every channel subscription and each rerun scans all messages. Add a by_channel index and query withIndex — the read set shrinks to one channel and scan cost to that channel's size",
      'WebSocket is too chatty — switch to polling',
      'Increase function timeout'
    ],
    answer: 1,
    explain:
      'This combines read sets, invalidation and scan cost. Indexing fixes both CPU (fewer docs scanned) and fan-out (fewer subscriptions invalidated).',
    boss: true,
    conceptId: 'public-function-hardening'
  },
  {
    id: 'boss-2',
    topic: 'Transactions & OCC',
    difficulty: 3,
    type: 'mcq',
    q: 'A game updates a single `leaderboard` doc (top 100 array) from every score submission (~500/s). Mutations time out with conflict errors. Best redesign?',
    options: [
      'Retry harder from the client',
      'Write each score as its own doc into a scores table with an index on score; the leaderboard query reads the top 100 via withIndex(...).order("desc").take(100). (Or use the aggregate component for ranks/counts.)',
      "Move scoring to an action so it isn't transactional",
      'Put the leaderboard in localStorage'
    ],
    answer: 1,
    explain:
      'Inserts of distinct docs don\'t conflict with each other. The index keeps scores sorted, so "top N" is a cheap range read — and it\'s reactive. Actions would trade conflicts for lost updates.',
    boss: true,
    conceptId: 'multi-version-snapshot'
  },
  {
    id: 'boss-3',
    topic: 'Platform features',
    difficulty: 3,
    type: 'mcq',
    q: 'You charge a card via Stripe and record the order. Which design is safest?',
    options: [
      'Client calls an action that charges Stripe, then the client calls a mutation to record it',
      'A mutation creates order{status:"pending"} and schedules an internal action (runAfter 0). The action calls Stripe with an idempotency key = orderId, then runs an internal mutation to set status "paid"/"failed". A Stripe webhook (httpAction) reconciles too.',
      'A mutation calls fetch to Stripe directly',
      'A query charges the card when the page loads'
    ],
    answer: 1,
    explain:
      "The intent is committed atomically with scheduling (no orphaned charge intent). Actions are at-most-once, so the idempotency key + webhook reconciliation cover crashes. Mutations can't fetch; queries must be side-effect free.",
    boss: true,
    conceptId: 'durable-scheduling'
  },
  {
    id: 'boss-4',
    topic: 'Functions',
    difficulty: 3,
    type: 'mcq',
    q: "A presence query returns users with `lastSeen > Date.now() - 60_000`. Users who go idle never disappear from the list until someone else heartbeats. Why, and what's a correct fix?",
    options: [
      'Bug in Convex caching — disable it',
      'Time passing isn\'t a write, so the query isn\'t invalidated. Fix: have heartbeats write, and either pass a coarse "now" bucket as an argument from the client (changing args = new subscription) or have a scheduled function mark users offline (a write that invalidates).',
      'Use Math.random to bust the cache',
      'Run the query in an action'
    ],
    answer: 1,
    explain:
      'Reactivity is driven by data changes in the read set. Make time explicit: as an argument, or as data written by the scheduler. (The @convex-dev/presence component packages this.)',
    boss: true,
    conceptId: 'function-kinds'
  },
  {
    id: 'boss-5',
    topic: 'Database & indexes',
    difficulty: 3,
    type: 'mcq',
    q: 'You need `teamId` to be required on 3M existing `tasks`. What sequence works?',
    options: [
      'Change the schema to v.id("teams") and push',
      'Add teamId as v.optional, deploy code that writes it on new docs, run a batched migration (paginated internal mutations, e.g. via the migrations component) to backfill, then make it required and push',
      'Delete all tasks and re-import',
      'One mutation that patches all 3M docs'
    ],
    answer: 1,
    explain:
      'Schema pushes validate existing data, and single transactions have limits. Widen → dual-write → backfill in batches → narrow.',
    boss: true,
    conceptId: 'document-tables'
  },
  {
    id: 'boss-6',
    topic: 'Sync engine',
    difficulty: 3,
    type: 'mcq',
    q: 'User submits a form (`await createPost()`), then you navigate to /posts which subscribes to posts:list. Can they briefly see a list WITHOUT their new post?',
    options: [
      'Yes, always — eventual consistency',
      "No for queries on the same ConvexReactClient: the mutation promise resolves only after the client's state reached the commit ts, and new subscriptions are answered at a ts ≥ the client's current one",
      'Only if they are on Wi-Fi',
      'Yes, unless you add a sleep'
    ],
    answer: 1,
    explain:
      "The client maintains a monotonic timestamp: by the time await returns, it's at or past the commit, and later results never go back in time. (A different client — e.g. ConvexHttpClient on a server render — doesn't share that guarantee.)",
    boss: true,
    conceptId: 'query-subscription'
  }
];
