import type { ModulePack } from '../../../courseSchema';

export const transactionsModule: ModulePack = {
  id: 'transactions',
  n: 4,
  title: 'Transactions, MVCC & OCC',
  kicker: 'How every mutation is serializable without locks',
  minutes: 30,
  summary:
    'Snapshots at timestamps, read sets as index ranges, a single committer, automatic retries, and how to avoid contention.',
  sections: [
    {
      id: 'why',
      title: 'Why transactions are the whole game',
      blocks: [
        {
          type: 'p',
          text: 'Every Convex `mutation` is a single ACID transaction. You never write `BEGIN`, `COMMIT`,`SELECT … FOR UPDATE`, or take a lock. The function body *is* the transaction: everything it reads comes from one consistent snapshot, and everything it writes either commits atomically or not at all.'
        },
        {
          type: 'p',
          text: 'Convex gets this without locks by combining two classic ideas: [[mvcc|MVCC]] (multi-version concurrency control: every write creates a new version stamped with a commit timestamp, and readers read “as of” a timestamp) and **OCC** (optimistic concurrency control: run the transaction without locking, then validate at commit time that nothing you read has changed; if it did, throw the work away and run it again).'
        },
        {
          type: 'callout',
          kind: 'analogy',
          title: 'Git rebase, but automatic',
          text: 'A mutation is like a branch cut from `main` at commit *T₀*. You do your work locally. When you try to merge, the server checks: did anyone push to `main` a change that touches a file you *read*? If not, fast-forward. If so, Convex throws your branch away and replays your function on the new `main` — automatically, without bothering you.'
        },
        {
          type: 'keyterms',
          terms: [
            {
              term: 'Timestamp (ts)',
              def: 'A monotonically increasing 64-bit logical/physical time assigned to each commit. Every document version is tagged with the ts of the commit that wrote it.'
            },
            {
              term: 'Snapshot / begin ts',
              def: 'The timestamp a function reads at. All reads see exactly the database as of that ts — no torn reads, no partial writes from others.'
            },
            {
              term: 'Read set',
              def: 'The set of index ranges (not just documents!) the function read. Includes ranges that returned nothing.'
            },
            {
              term: 'Write set',
              def: 'The documents the function inserted, patched, replaced or deleted, buffered in memory until commit.'
            },
            {
              term: 'Committer',
              def: 'A single serialized component in the backend that validates and applies transactions in timestamp order.'
            },
            {
              term: 'OCC conflict',
              def: 'A commit between your begin ts and your commit ts wrote something inside your read set. Your transaction is rejected and retried.'
            }
          ]
        }
      ]
    },
    {
      id: 'mvcc',
      title: 'MVCC: every write is a new version at a timestamp',
      blocks: [
        {
          type: 'p',
          text: 'Convex never updates a document “in place” at the logical level. A `context.db.patch(id, …)` produces a new*revision* of that document, keyed by `(id, ts)`. Index entries are versioned the same way:`(indexId, indexKey, ts)`. To read “the database at ts = 1000” you take, for each key, the latest version with`ts ≤ 1000`. Deletes are tombstone versions.'
        },
        {
          type: 'compare',
          caption:
            'One document, many versions. A reader at snapshot ts=200 sees the version written at ts=180, whatever commits after.',
          head: ['Commit timestamp', 'Stored version of user:42', 'Reader that sees it'],
          rows: [
            ['100', '`{ credits: 10 }`', 'a reader at snapshot ts=150'],
            ['180', '`{ credits: 7 }`', 'a reader at snapshot ts=200'],
            ['240', 'deleted (a tombstone)', 'a reader at snapshot ts=260 finds no document']
          ]
        },
        {
          type: 'p',
          text: 'This is what makes reads cheap and safe: a query at ts=200 can keep reading while ten other mutations commit, and it will never see any of them. It also means a *whole function* sees one frozen world — there is no “read committed” weirdness where two reads in the same function disagree.'
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Retention',
          text: 'Old versions can’t live forever. The backend keeps a bounded window of history (on the order of minutes, approximately) and garbage-collects older revisions. That window is what lets in-flight transactions keep reading their snapshot and lets the committer check for conflicts.'
        }
      ]
    },
    {
      id: 'read-sets',
      title: 'Read sets are index ranges, not just rows',
      blocks: [
        {
          type: 'p',
          text: "When your function calls `context.db.query('messages').withIndex('by_channel', q => q.eq('channel', c))`, the backend doesn’t just remember the documents it returned. It records the **interval of the index** that was scanned: `by_channel ∈ [ (c), (c, +∞) )`. This is crucial for correctness:"
        },
        {
          type: 'list',
          items: [
            'If someone *inserts* a new message into channel `c`, it lands inside that interval — a conflict (or, for queries, an invalidation), even though you never “read” that document. This is how Convex prevents **phantoms**.',
            'If someone inserts into channel `d`, it’s outside the interval — no conflict.',
            '`context.db.get(id)` records a point range on the by-id index.',
            '`.take(10)` on an ordered index records only the range actually traversed (up to the 10th key), so it’s narrower than `.collect()`.',
            '`.filter(…)` does *not* narrow the read set: the filter runs in JS over documents the index scan already read. Filtering a full-table scan means your read set is the whole table.'
          ]
        },
        {
          type: 'code',
          title: 'convex/messages.ts — what goes into the read set',
          lang: 'ts',
          code: 'export const sendAndCount = mutation({\n  args: { channel: v.id("channels"), body: v.string() },\n  handler: async (context, { channel, body }) => {\n    // READ: point range on channels.by_id = [channel]\n    const ch = await context.db.get(channel);\n    if (!ch) throw new Error("no channel");\n\n    // READ: range on messages.by_channel = [(channel, -inf), (channel, +inf)]\n    const recent = await context.db\n      .query("messages")\n      .withIndex("by_channel", (range) => range.eq("channel", channel))\n      .order("desc")\n      .take(50); // only the traversed prefix of the range is recorded\n\n    // WRITE: buffered in the write set, invisible to others until commit\n    await context.db.insert("messages", { channel, body });\n    await context.db.patch(channel, { lastMessageAt: Date.now() });\n    return recent.length;\n  },\n});'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Same mechanism, two jobs',
          text: 'The exact same read-set data structure is used twice: by the **committer** to detect OCC conflicts for mutations, and by the **subscription manager** to decide which live queries to re-run. Learn read sets once and you understand both transactions and reactivity.'
        }
      ]
    },
    {
      id: 'occ',
      title: 'The commit protocol, step by step',
      blocks: [
        {
          type: 'p',
          text: 'A mutation executes in a V8 isolate against a snapshot at `begin_ts`. Reads go to the database layer (through indexes at `begin_ts`); writes accumulate in a pending write set in memory, and your own subsequent reads see your own pending writes. When the handler returns, the runner ships `(begin_ts, read set, write set)` to the Committer.'
        },
        {
          type: 'p',
          text: 'The committer — conceptually a single serial loop — does roughly:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            'Pick a new `commit_ts` greater than every previous commit.',
            'Look at every transaction committed in `(begin_ts, commit_ts)` (it keeps a recent in-memory write log for exactly this).',
            'If any of their writes fall inside any of your read ranges → **reject: OCC conflict**.',
            'Otherwise, durably append your writes (documents + index entries at `commit_ts`) to persistence, then publish the commit to the write log so subscriptions can be invalidated.',
            'Respond to the client with success and the `commit_ts`.'
          ]
        },
        {
          type: 'p',
          text: 'On a conflict the function runner simply **re-runs your entire handler** at a fresh snapshot. This is invisible to you except as latency; after a bounded number of retries it gives up with an error suggesting the documents are too contended.'
        },
        {
          type: 'flow',
          title: 'Two concurrent mutations, one conflict, one retry',
          height: 440,
          caption:
            'This is why mutation handlers must be deterministic and side-effect free: they may run more than once.',
          nodes: [
            {
              id: 'a',
              label: 'Mutation A',
              sub: 'buyTicket (client 1)',
              x: 30,
              y: 40,
              tone: 'yellow',
              code: ['application.mutation', 'db.transaction']
            },
            {
              id: 'b',
              label: 'Mutation B',
              sub: 'buyTicket (client 2)',
              x: 30,
              y: 300,
              tone: 'purple',
              code: ['application.mutation', 'db.transaction']
            },
            {
              id: 'snap',
              label: 'Snapshot @ ts=500',
              sub: 'event.remaining = 1',
              x: 310,
              y: 170,
              w: 200,
              code: ['db.snapshot', 'db.timestamp']
            },
            {
              id: 'com',
              label: 'Committer',
              sub: 'serial, validates',
              x: 600,
              y: 170,
              tone: 'red',
              code: ['db.committer', 'db.occ', 'db.nextCommitTs']
            },
            {
              id: 'log',
              label: 'Write log + persistence',
              sub: 'ts=510: remaining=0',
              x: 800,
              y: 40,
              w: 180,
              code: ['db.writeLog', 'persistence.sqliteWrite']
            },
            {
              id: 'retry',
              label: 'Retry B @ ts=511',
              sub: 'sees remaining = 0',
              x: 800,
              y: 300,
              w: 180,
              code: ['application.mutation', 'db.commitConflict']
            }
          ],
          edges: [
            {
              id: 'a-snap',
              from: 'a',
              to: 'snap',
              label: 'read event',
              code: ['db.readSet', 'db.indexRange']
            },
            {
              id: 'b-snap',
              from: 'b',
              to: 'snap',
              label: 'read event',
              code: ['db.readSet', 'db.indexRange']
            },
            {
              id: 'a-com',
              from: 'a',
              to: 'com',
              label: 'commit',
              code: ['db.committer', 'db.writes']
            },
            {
              id: 'com-log',
              from: 'com',
              to: 'log',
              label: 'apply ts=510',
              code: ['db.publish', 'persistence.sqliteWrite']
            },
            {
              id: 'b-com',
              from: 'b',
              to: 'com',
              label: 'commit',
              code: ['db.committer', 'db.occ']
            },
            {
              id: 'com-retry',
              from: 'com',
              to: 'retry',
              label: 'conflict!',
              code: ['db.commitConflict', 'application.mutation']
            }
          ],
          steps: [
            {
              title: 'Both start at the same snapshot',
              text: 'A and B both begin at ts=500. Each reads the event document and sees remaining = 1. Neither takes a lock; they run truly in parallel in separate isolates.',
              nodes: ['a', 'b', 'snap'],
              edges: ['a-snap', 'b-snap']
            },
            {
              title: 'Both decide to buy',
              text: 'Each handler computes remaining - 1 = 0 and buffers a patch in its private write set, plus an insert into tickets. Nothing is visible to anyone else yet.',
              nodes: ['a', 'b']
            },
            {
              title: 'A reaches the committer first',
              text: 'A submits begin_ts=500, read set {events.by_id[event]}, write set {event: remaining=0, tickets: +1}. No commits happened in (500, now), so validation passes.',
              nodes: ['a', 'com'],
              edges: ['a-com']
            },
            {
              title: 'A is committed at ts=510',
              text: 'The committer assigns commit_ts=510, durably writes the new document revisions and index entries, and appends them to the in-memory write log. Subscriptions reading this event are invalidated.',
              nodes: ['com', 'log'],
              edges: ['com-log']
            },
            {
              title: 'B submits — and is checked against ts=510',
              text: "B also has begin_ts=500. The committer scans commits in (500, now) and finds ts=510 wrote events.by_id[event], which is inside B's read set. That is an OCC conflict: B read stale data.",
              nodes: ['b', 'com', 'log'],
              edges: ['b-com']
            },
            {
              title: 'B is discarded and transparently retried',
              text: "B's write set is thrown away (it never touched disk). The runner re-executes B's handler from the top at a fresh snapshot, ts=511.",
              nodes: ['com', 'retry'],
              edges: ['com-retry']
            },
            {
              title: 'The retry sees the truth',
              text: 'Now B reads remaining = 0 and throws "sold out" (or returns gracefully). Result: exactly one ticket sold. No lock, no `SELECT FOR UPDATE`, no race — and the client code is the naive version.',
              nodes: ['retry']
            }
          ]
        }
      ]
    },
    {
      id: 'determinism',
      title: 'Why determinism is non-negotiable',
      blocks: [
        {
          type: 'p',
          text: 'Because the runtime may execute your mutation 1, 2 or 5 times, the only observable effects allowed are database writes (which are atomic with the commit) and scheduled functions (which are also written transactionally into a system table). Everything else would leak out of a discarded attempt. So the Convex runtime for queries and mutations:'
        },
        {
          type: 'list',
          items: [
            'disallows `fetch` and other network I/O (that’s what actions are for);',
            'seeds `Math.random()` deterministically per execution;',
            'freezes `Date.now()` / `new Date()` at the start of the function so time doesn’t advance during it;',
            'runs in a V8 isolate with no filesystem and no Node APIs (unless you opt into the Node runtime — actions only).'
          ]
        },
        {
          type: 'code',
          title: "❌ Side effect inside a mutation (won't even run)",
          lang: 'ts',
          code: 'export const checkout = mutation({\n  args: { cartId: v.id("carts") },\n  handler: async (context, { cartId }) => {\n    const cart = await context.db.get(cartId);\n    // fetch is not available in mutations. Even if it were, a retry\n    // after an OCC conflict would charge the card twice.\n    await fetch("https://api.stripe.com/v1/charges", { method: "POST" });\n    await context.db.patch(cartId, { status: "paid" });\n  },\n});'
        },
        {
          type: 'code',
          title: '✅ Commit intent, then do the side effect in an action',
          lang: 'ts',
          code: 'export const checkout = mutation({\n  args: { cartId: v.id("carts") },\n  handler: async (context, { cartId }) => {\n    await context.db.patch(cartId, { status: "charging" });\n    // Scheduling is transactional: it only happens if this commit succeeds,\n    // and it happens exactly once even if this handler was retried.\n    await context.scheduler.runAfter(0, internal.payments.charge, { cartId });\n  },\n});\n\nexport const charge = internalAction({\n  args: { cartId: v.id("carts") },\n  handler: async (context, { cartId }) => {\n    const response = await fetch("https://api.stripe.com/...", { method: "POST" });\n    await context.runMutation(internal.carts.markPaid, { cartId, ok: response.ok });\n  },\n});'
        },
        {
          type: 'callout',
          kind: 'rule',
          text: 'Mutations decide; actions do. Put the “what should happen” in a mutation (transactional, retryable), and push the “talk to the outside world” into an action that records results via another mutation.'
        }
      ]
    },
    {
      id: 'serializable',
      title: 'Isolation level: serializable, by construction',
      blocks: [
        {
          type: 'p',
          text: 'Validating the full read set (ranges included) against every intervening commit is exactly the condition for**serializability**: the final state is as if all mutations ran one at a time in commit-timestamp order. Because commit timestamps are assigned by a single committer and a client only gets “success” after the commit is durable, the order also respects real time — this is usually called **strict serializability**.'
        },
        {
          type: 'compare',
          caption: 'Anomalies vs. isolation level',
          head: ['Anomaly', 'Postgres default (Read Committed)', 'Snapshot Isolation', 'Convex'],
          rows: [
            ['Dirty read', 'Prevented', 'Prevented', 'Prevented'],
            ['Non-repeatable read (two reads disagree)', 'Possible', 'Prevented', 'Prevented (one snapshot)'],
            ['Phantom (new row appears in a range)', 'Possible', 'Prevented for reads', 'Prevented (range read sets)'],
            ['Lost update (read-modify-write race)', 'Possible', 'Prevented (first-committer-wins)', 'Prevented'],
            ['Write skew (two txns check, both write disjoint rows)', 'Possible', 'Possible', 'Prevented']
          ]
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Write skew is the interesting one',
          text: 'Classic example: “at least one doctor must be on call.” Two doctors each read *both* on-call rows, see 2, and each set *their own* row to off. Under snapshot isolation both commit (they wrote different rows) and you end up with 0 doctors. In Convex the second commit conflicts because the first one wrote a row inside its read set.'
        }
      ]
    },
    {
      id: 'impossible',
      title: 'Race conditions you no longer have to think about',
      blocks: [
        {
          type: 'p',
          text: 'All of these are written the “naive” way in Convex and are still correct:'
        },
        {
          type: 'code',
          title: 'Unique username — no unique constraint needed',
          lang: 'ts',
          code: 'export const claimUsername = mutation({\n  args: { name: v.string() },\n  handler: async (context, { name }) => {\n    const existing = await context.db\n      .query("users")\n      .withIndex("by_name", (range) => range.eq("name", name))\n      .unique();\n    if (existing) throw new ConvexError("taken");\n    // If another claim for the same name commits between our read and our commit,\n    // it inserts into by_name[name] — inside our read range — so we retry and see it.\n    return await context.db.insert("users", { name });\n  },\n});'
        },
        {
          type: 'list',
          items: [
            '**Double-spend / overdraft**: read balance, check, decrement — safe.',
            '**Inventory oversell**: the ticket example above.',
            '**Counter increments**: `patch(id, { n: doc.n + 1 })` never loses an increment (but see hot spots below).',
            '**Check-then-insert uniqueness**: as above; index range reads make the “empty result” part of the read set.',
            '**Multi-document invariants**: move money between two accounts atomically.'
          ]
        }
      ]
    },
    {
      id: 'hot',
      title: 'Contention: hot documents and broad reads',
      blocks: [
        {
          type: 'p',
          text: 'OCC is fantastic when conflicts are rare and terrible when they are constant. Two patterns cause most real-world trouble:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**Hot documents.** A single global counter / “stats” doc patched by every mutation. Every concurrent writer conflicts with every other; throughput collapses to roughly one commit per round-trip and retries pile up.',
            "**Broad read ranges.** A mutation that does `context.db.query('orders').collect()` (or a full-table`.filter`) has the whole table in its read set — *any* insert anywhere in `orders` conflicts with it. Same for queries: a subscription over a whole table is invalidated by every write to that table."
          ]
        },
        {
          type: 'code',
          title: 'Sharded counter — spread writes across N docs',
          lang: 'ts',
          code: 'const SHARDS = 16;\n\nexport const increment = mutation({\n  args: { name: v.string() },\n  handler: async (context, { name }) => {\n    const shard = Math.floor(Math.random() * SHARDS); // deterministic per attempt is fine\n    const shardRow = await context.db\n      .query("counters")\n      .withIndex("by_name_shard", (range) => range.eq("name", name).eq("shard", shard))\n      .unique();\n    if (shardRow) await context.db.patch(shardRow._id, { value: shardRow.value + 1 });\n    else await context.db.insert("counters", { name, shard, value: 1 });\n  },\n});\n\nexport const read = query({\n  args: { name: v.string() },\n  handler: async (context, { name }) => {\n    const shards = await context.db\n      .query("counters")\n      .withIndex("by_name_shard", (range) => range.eq("name", name))\n      .collect();\n    return shards.reduce((sum, shardRow) => sum + shardRow.value, 0);\n  },\n});'
        },
        {
          type: 'compare',
          caption: 'Mitigations',
          head: ['Problem', 'Fix', 'Why it works'],
          rows: [
            [
              'Global counter',
              'Sharded counter component / N shard docs',
              'Writers usually touch different docs → disjoint write & read sets'
            ],
            [
              'Count / sum over a table',
              '@convex-dev/aggregate (B-tree of counts in docs)',
              'O(log n) reads; writes touch only a few internal nodes'
            ],
            [
              'Big doc patched by many fields',
              'Split into several docs (e.g. presence separate from profile)',
              'Unrelated updates stop conflicting'
            ],
            ['Mutation reads whole table', 'withIndex + eq/range + take(n)', 'Read set shrinks to a small interval'],
            [
              'Fan-out write to many docs',
              'Batch via scheduler in chunks',
              'Smaller transactions, fewer overlap windows'
            ],
            [
              'Throttled writes from many clients',
              'Workpool / rate limiter components',
              'Control parallelism on a hot resource'
            ]
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Symptoms in the dashboard',
          text: 'Contention shows up as mutations with high latency and log lines about write conflicts / retries naming the table. If you see it, find what document or range everyone is touching.'
        }
      ]
    },
    {
      id: 'queries-actions',
      title: 'Queries are snapshots too; actions are not transactions',
      blocks: [
        {
          type: 'p',
          text: 'A `query` also runs at a single snapshot timestamp, so it is internally consistent. It never commits, so it never conflicts — instead, its read set is registered with the subscription manager, and any later commit that overlaps it causes a re-run (Module 5).'
        },
        {
          type: 'p',
          text: 'An `action` is just code that may call `context.runQuery` / `context.runMutation`. **Each call is its own transaction** at its own timestamp. Two `runQuery` calls in one action can observe different database states, and a `runMutation` followed by a failure leaves the first write committed.'
        },
        {
          type: 'code',
          title: '❌ Read-modify-write split across transactions in an action',
          lang: 'ts',
          code: 'export const bad = action({\n  handler: async (context) => {\n    const count = await context.runQuery(api.counter.get);      // tx 1 @ ts=100\n    await context.runMutation(api.counter.set, { count: count + 1 }); // tx 2 @ ts=140\n    // Any increment committed between 100 and 140 is lost. Do the\n    // read-modify-write inside ONE mutation instead.\n  },\n});'
        },
        {
          type: 'compare',
          head: ['', 'query', 'mutation', 'action'],
          rows: [
            ['Transaction?', 'Read-only snapshot', 'Yes, serializable', 'No (each runX is separate)'],
            ['Retried automatically?', 'Re-run on invalidation', 'Yes, on OCC conflict', 'No (at-most-once)'],
            ['Side effects / fetch', 'No', 'No', 'Yes'],
            ['Deterministic required', 'Yes', 'Yes', 'No'],
            ['Reactive / cached', 'Yes', '—', 'No']
          ]
        }
      ]
    },
    {
      id: 'limits',
      title: 'Transaction limits (and why they exist)',
      blocks: [
        {
          type: 'p',
          text: 'Because a transaction is validated as a unit and must fit in a commit, Convex bounds its size. Exact numbers change — check the docs — but approximately:'
        },
        {
          type: 'list',
          items: [
            'Documents scanned per function: on the order of tens of thousands (~32k); bytes read ~16 MiB.',
            'Documents written per mutation: on the order of ~16k; bytes written ~16 MiB.',
            'User-code execution time for queries/mutations: about 1 second; actions: up to about 10 minutes.',
            'Single document: ~1 MiB.'
          ]
        },
        {
          type: 'callout',
          kind: 'rule',
          text: 'If you’re anywhere near these limits in one transaction, the design is wrong: paginate, batch through the scheduler, or maintain incremental aggregates.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: "Mutation X starts at timestamp 40 and only looks up orders for customer 'ana' through an index on customer. Before X commits, mutation Y commits a new order for customer 'ben'. What happens to X?",
          options: [
            'X conflicts and retries, because the orders table changed',
            "X commits; Y's write is outside X's read range",
            "X commits but sees Y's order",
            'X is aborted with an error to the client'
          ],
          answer: 1,
          explain:
            "Conflicts are computed on index ranges. Y wrote into the customer index at key 'ben', which is outside X's recorded interval for 'ana', so there is no overlap and X commits. Table-level changes don't matter, ranges do.",
          conceptId: 'multi-version-snapshot'
        },
        {
          type: 'check',
          q: 'Which anomaly does Convex prevent that plain snapshot isolation does NOT?',
          options: ['Dirty reads', 'Write skew', 'Non-repeatable reads', 'Lost updates'],
          answer: 1,
          explain:
            "Snapshot isolation checks only write–write conflicts. Convex validates the read set (including ranges) against intervening writes, which also catches read–write dependencies that cause write skew. That's serializability.",
          conceptId: 'multi-version-snapshot'
        },
        {
          type: 'check',
          q: 'In claimUsername, the index query returned NO document. Why can a concurrent insert of the same name still cause a conflict?',
          options: [
            'Convex locks the whole users table during mutations',
            'The read set contains the scanned index range by_name[name], even though it was empty',
            'unique() takes a write lock',
            "It can't — you need a unique index"
          ],
          answer: 1,
          explain:
            'Read sets record ranges, not just returned docs. An empty range read is still a read; an insert into that range by someone else overlaps it and invalidates your transaction.',
          conceptId: 'optimistic-concurrency'
        },
        {
          type: 'check',
          q: 'A checkout mutation records a sale and then reads every row of the sales table to recompute revenue. As traffic grows, it starts failing with write conflicts. Best fix?',
          options: [
            'Wrap it in a try/catch and retry manually',
            'Keep a running total via an aggregate/sharded counter and read only that',
            'Move it to an action',
            'Use .filter() instead of .collect()'
          ],
          answer: 1,
          explain:
            "The full-table read means every concurrent insert conflicts. Maintain the aggregate incrementally (narrow reads/writes). Manual retries don't help (Convex already retries), actions lose transactionality, and .filter still scans the whole table.",
          conceptId: 'optimistic-concurrency'
        },
        {
          type: 'check',
          q: 'An action calls runMutation(A) successfully, then fetch() throws. What is the state?',
          options: [
            'A is rolled back',
            'A remains committed; the action fails',
            'The whole action is retried automatically',
            'A is retried'
          ],
          answer: 1,
          explain:
            'Actions are not transactional. Each runMutation commits independently. Convex does not automatically retry actions because they may have external side effects; design idempotent steps or use workflow/workpool components.',
          conceptId: 'write-contention'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['multi-version-snapshot', 'optimistic-concurrency', 'write-contention'],
  glossary: [
    {
      id: 'mvcc',
      term: 'MVCC (multi-version concurrency control)',
      definition: 'Every write adds a new version of a document at a timestamp, so readers see a fixed snapshot.'
    }
  ]
};
