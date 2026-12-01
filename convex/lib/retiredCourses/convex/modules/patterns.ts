import type { ModulePack } from '../../../courseSchema';

export const patternsModule: ModulePack = {
  id: 'patterns',
  n: 8,
  title: 'Patterns & pitfalls',
  kicker: 'Security · performance · contention · migrations · testing',
  minutes: 40,
  summary:
    'How experts structure Convex apps: validation and authz, index-bound reads, contention-free writes, the action sandwich, migrations, testing, types, plus a one-page cheat sheet of the whole course.',
  sections: [
    {
      id: 'pt-api',
      title: 'Your functions ARE your API: validate and authorize everything',
      blocks: [
        {
          type: 'p',
          text: "Every exported `query`, `mutation` and `action` can be called by anyone holding your deployment URL, with any arguments. There's no API gateway and no row-level security layer between the client and your code. That keeps the security model simple: **each public function is an endpoint, and its handler is the policy**."
        },
        {
          type: 'code',
          title: '❌ Spot the bug',
          lang: 'ts',
          code: 'export const deleteNote = mutation({\n  handler: async (context, { id }: { id: Id<"notes"> }) => {\n    await context.db.delete(id);\n  },\n});',
          note: "Three bugs. (1) No `args` validator: the TypeScript type is erased at runtime, so a caller can send any value, even an ID from another table. (2) No authentication. (3) No ownership check, so anyone can delete anyone's note."
        },
        {
          type: 'code',
          title: '✅ Fixed',
          lang: 'ts',
          code: 'export const deleteNote = mutation({\n  args: { id: v.id("notes") },              // runtime-validated + typed\n  returns: v.null(),\n  handler: async (context, { id }) => {\n    const user = await requireUser(context);     // throws if unauthenticated\n    const note = await context.db.get(id);\n    if (!note || note.ownerId !== user._id) throw new ConvexError("Not found");\n    await context.db.delete(id);\n    return null;\n  },\n});'
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'The three-line rule',
          text: 'Every public function starts with: **args validator** → **identity** → **authorization on the specific documents**. Anything only your backend should call is an `internalQuery` / `internalMutation` / `internalAction`. Those are only reachable through `internal.*` refs from other functions, the scheduler, crons or the CLI/dashboard.'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'ConvexError vs Error',
          text: 'Throw `new ConvexError(data)` for expected, user-facing failures. Its `data` is sent to the client intact. A plain `Error` in production is redacted to a generic "Server Error" (with a request ID), so internals don\'t leak.'
        }
      ]
    },
    {
      id: 'pt-helpers',
      title: 'convex-helpers: custom functions, RLS, relationships, Zod',
      blocks: [
        {
          type: 'p',
          text: '`convex-helpers` is the semi-official utility library. The most important piece is **custom functions**: wrap `query`/`mutation` once so every function gets auth, a `user` on `context`, and optionally a row-level-security wrapped `context.db`.'
        },
        {
          type: 'code',
          title: 'convex/lib/functions.ts',
          lang: 'ts',
          code: 'import { customQuery, customMutation, customCtx } from "convex-helpers/server/customFunctions";\nimport { wrapDatabaseReader, wrapDatabaseWriter } from "convex-helpers/server/rowLevelSecurity";\nimport { query, mutation } from "../_generated/server";\n\nasync function getUserOrThrow(context: QueryCtx) {\n  const identity = await context.auth.getUserIdentity();\n  if (!identity) throw new ConvexError("Unauthenticated");\n  const user = await context.db.query("users")\n    .withIndex("by_token", (range) => range.eq("tokenIdentifier", identity.tokenIdentifier))\n    .unique();\n  if (!user) throw new ConvexError("User not found");\n  return user;\n}\n\nconst rules = (user: Doc<"users">) => ({\n  notes: {\n    read: async (_context, note) => note.ownerId === user._id || note.public,\n    modify: async (_context, note) => note.ownerId === user._id,\n  },\n});\n\nexport const userQuery = customQuery(query, customCtx(async (context) => {\n  const user = await getUserOrThrow(context);\n  return { user, db: wrapDatabaseReader(context, context.db, rules(user)) };\n}));\n\nexport const userMutation = customMutation(mutation, customCtx(async (context) => {\n  const user = await getUserOrThrow(context);\n  return { user, db: wrapDatabaseWriter(context, context.db, rules(user)) };\n}));\n\n// usage: export const mine = userQuery({ args: {}, handler: (context) => context.db.query("notes")... })'
        },
        {
          type: 'list',
          items: [
            '**Relationships**: `getOneFrom`, `getManyFrom`, `getManyVia` for 1:N and N:M lookups over indexes.',
            '**Zod**: `zCustomQuery` / `zodToConvex` if you prefer Zod schemas (refinements are checked in your handler, not by the backend validator).',
            "**Triggers**: run code whenever a table is written through a wrapped `context.db`. Good for denormalized counts and aggregates. It's a code-level wrapper, not a database trigger, so writes that bypass the wrapper don't fire.",
            '**Others**: `paginator`/`stream` helpers (merge/filter streams over indexes), `asyncMap`, cross-origin request router, sessions, hono integration, `crud` generator.'
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: "RLS wrappers aren't magic",
          text: "The row-level-security wrapper checks rules on every document read through the wrapped `db`. Reads that a rule filters out still count against scan limits and cost. Use indexes to narrow first. The rules are a safety net for data you shouldn't see, not a query planner."
        }
      ]
    },
    {
      id: 'pt-indexes',
      title: 'Read patterns: indexes, bounds, and the cost of .filter()',
      blocks: [
        {
          type: 'p',
          text: 'The backend has no query planner. `.filter()` is a predicate applied to every document the scan visits. Every document read counts toward the transaction\'s read limits and goes into the read set, which means it\'s a potential cause of invalidation and conflicts. `withIndex` turns "scan and discard" into "seek a range".'
        },
        {
          type: 'code',
          title: '❌ Spot the bug',
          lang: 'ts',
          code: 'export const unreadForUser = query({\n  args: { userId: v.id("users") },\n  handler: async (context, { userId }) => {\n    const all = await context.db.query("notifications").collect();   // full table scan\n    return all.filter((notification) => notification.userId === userId && !notification.read);   // JS filter after the fact\n  },\n});',
          note: "This reads every notification in the system. It's fine at 100 rows, hits the transaction scan limit at tens of thousands, and the read set covers *the whole table*. Any write by any user invalidates this query for *every* subscriber."
        },
        {
          type: 'code',
          title: '✅ Fixed — compound index + bounded read',
          lang: 'ts',
          code: '// schema.ts\nnotifications: defineTable({ userId: v.id("users"), read: v.boolean(), body: v.string() })\n  .index("by_user_read", ["userId", "read"]),\n\n// notifications.ts\nexport const unreadForUser = query({\n  args: { userId: v.id("users") },\n  handler: (context, { userId }) =>\n    context.db.query("notifications")\n      .withIndex("by_user_read", (range) => range.eq("userId", userId).eq("read", false))\n      .order("desc")\n      .take(50),\n});',
          note: 'The read set is now the index range `[userId, false, *]`. Only writes inside that range invalidate this subscription.'
        },
        {
          type: 'compare',
          caption: 'Pick the right read',
          head: ['Pattern', 'When', 'Risk'],
          rows: [
            [
              '`.withIndex(...).unique()`',
              'Exactly one match expected',
              'Throws if more than one: good for invariants'
            ],
            ['`.withIndex(...).first()`', 'Latest / any one match', 'None'],
            ['`.withIndex(...).take(n)`', 'Bounded lists', 'None'],
            ['`.withIndex(...).paginate(opts)`', 'Unbounded lists in UI', 'Pages are reactive and can grow or shrink'],
            [
              '`.withIndex(...).collect()`',
              'Small bounded sets (≈ under 1000)',
              'Unbounded growth → hits limits later'
            ],
            ['`.filter(...)` after withIndex', 'Residual predicate on a small range', 'Scans whatever the range holds'],
            ['`.query(t).collect()`', 'Admin / migration only', 'Full scan, whole-table read set']
          ]
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Index design heuristics',
          text: 'Put equality fields first and the range/sort field last (`["channel", "_creationTime"]` is implicit, since every index ends with `_creationTime` then `_id`). One index can serve many prefixes: `by_a_b_c` also serves queries on `a` and on `a,b`, so you rarely need `by_a` too. Each index adds write cost and storage. A field you only display doesn\'t need indexing.'
        }
      ]
    },
    {
      id: 'pt-pagination',
      title: 'Pagination done right',
      blocks: [
        {
          type: 'code',
          title: 'Reactive cursor pagination',
          lang: 'ts',
          code: '// server\nexport const list = query({\n  args: { channel: v.id("channels"), paginationOpts: paginationOptsValidator },\n  handler: (context, input) =>\n    context.db.query("messages")\n      .withIndex("by_channel", (range) => range.eq("channel", input.channel))\n      .order("desc")\n      .paginate(input.paginationOpts),\n});\n\n// client\nconst { results: messages, status, loadMore } = usePaginatedQuery(\n  api.messages.list,\n  { channel },\n  { initialNumItems: 25 },\n);\n// status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted"'
        },
        {
          type: 'callout',
          kind: 'deep',
          title: "Why pages don't drift",
          text: 'Each page is its own subscription over a key range [cursor, endCursor]. When a page is first loaded, its end cursor gets pinned: the client re-subscribes with `endCursor` so the page keeps covering the same key range as items are inserted or deleted. New messages make the first page grow instead of shifting every page by one. No duplicates, no gaps, fully reactive.'
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Offset pagination & counts',
          text: 'There\'s no `OFFSET` and no cheap `count()`. "Page 37 of 120" or "1,204 results" needs an aggregate (the aggregate component gives O(log n) count/offset), or a denormalized counter you maintain in your mutations.'
        }
      ]
    },
    {
      id: 'pt-contention',
      title: 'Write patterns: denormalization, counters, hot documents',
      blocks: [
        {
          type: 'p',
          text: 'OCC makes conflicts cheap to detect but expensive when they happen often. Two mutations conflict when one writes something the other **read**. A single document that every mutation reads and writes (a global counter, a "last updated" field on a parent) serializes all your traffic. Retries pile up, and past a certain rate the mutation fails with a write-conflict error.'
        },
        {
          type: 'flow',
          title: 'Hot-document contention vs sharding',
          height: 340,
          nodes: [
            {
              id: 'm1',
              label: 'like #1',
              sub: 'mutation',
              x: 20,
              y: 20,
              w: 140,
              tone: 'yellow',
              code: ['server.dbWriter', 'application.mutation']
            },
            {
              id: 'm2',
              label: 'like #2',
              sub: 'mutation',
              x: 20,
              y: 130,
              w: 140,
              tone: 'yellow',
              code: ['server.dbWriter', 'application.mutation']
            },
            {
              id: 'm3',
              label: 'like #3',
              sub: 'mutation',
              x: 20,
              y: 240,
              w: 140,
              tone: 'yellow',
              code: ['server.dbWriter', 'application.mutation']
            },
            {
              id: 'hot',
              label: 'post.likes',
              sub: 'one hot doc',
              x: 330,
              y: 130,
              tone: 'red',
              code: ['db.occ', 'db.commitConflict', 'application.mutation']
            },
            {
              id: 's1',
              label: 'shard 0',
              sub: 'counter doc',
              x: 640,
              y: 20,
              w: 140,
              tone: 'purple',
              code: ['db.occ', 'db.readSet']
            },
            {
              id: 's2',
              label: 'shard 1',
              sub: 'counter doc',
              x: 640,
              y: 130,
              w: 140,
              tone: 'purple',
              code: ['db.occ', 'db.readSet']
            },
            {
              id: 's3',
              label: 'shard 2',
              sub: 'counter doc',
              x: 640,
              y: 240,
              w: 140,
              tone: 'purple',
              code: ['db.occ', 'db.readSet']
            },
            {
              id: 'read',
              label: 'count query',
              sub: 'sum shards',
              x: 830,
              y: 130,
              w: 150,
              tone: 'plain',
              code: ['server.dbReader', 'db.readSet']
            }
          ],
          edges: [
            {
              id: 'a',
              from: 'm1',
              to: 'hot',
              code: ['db.commitConflict', 'application.mutation']
            },
            {
              id: 'b',
              from: 'm2',
              to: 'hot',
              code: ['db.commitConflict', 'application.mutation']
            },
            {
              id: 'c',
              from: 'm3',
              to: 'hot',
              code: ['db.commitConflict', 'application.mutation']
            },
            {
              id: 'd',
              from: 'm1',
              to: 's1',
              code: ['server.dbWriter', 'db.writes']
            },
            {
              id: 'e',
              from: 'm2',
              to: 's3',
              code: ['server.dbWriter', 'db.writes']
            },
            {
              id: 'f',
              from: 'm3',
              to: 's2',
              code: ['server.dbWriter', 'db.writes']
            },
            {
              id: 'g',
              from: 's1',
              to: 'read',
              code: ['server.dbReader', 'db.indexRange']
            },
            {
              id: 'h',
              from: 's2',
              to: 'read',
              code: ['server.dbReader', 'db.indexRange']
            },
            {
              id: 'i',
              from: 's3',
              to: 'read',
              code: ['server.dbReader', 'db.indexRange']
            }
          ],
          steps: [
            {
              title: 'Naive: read-modify-write one doc',
              text: 'Each like does const p = await context.db.get(postId); context.db.patch(postId, { likes: p.likes + 1 }). Every mutation reads and writes the same document.',
              nodes: ['m1', 'm2', 'm3', 'hot'],
              edges: ['a', 'b', 'c']
            },
            {
              title: 'OCC conflicts',
              text: 'Three run concurrently at the same begin timestamp. The first commits. The other two find that their read set (post.likes) was written after they began, so they abort and retry. Throughput collapses to one commit at a time on that doc.',
              nodes: ['hot'],
              edges: ['a', 'b', 'c']
            },
            {
              title: 'Shard the write',
              text: 'Each increment picks a random shard (0..N-1) and only reads and writes that shard document. Concurrent likes mostly touch different documents, so they rarely conflict.',
              nodes: ['m1', 'm2', 'm3', 's1', 's2', 's3'],
              edges: ['d', 'e', 'f']
            },
            {
              title: 'Pay on read',
              text: 'The count query reads all N shards and sums them. Reads never conflict with each other; the query re-runs when any shard changes.',
              nodes: ['s1', 's2', 's3', 'read'],
              edges: ['g', 'h', 'i']
            },
            {
              title: 'Or use the component',
              text: '@convex-dev/sharded-counter packages this. @convex-dev/aggregate goes further, with sums, ranks and offsets in O(log n) using a B-tree whose nodes are documents.',
              nodes: ['read'],
              edges: []
            }
          ]
        },
        {
          type: 'code',
          title: 'Denormalize deliberately, in the same mutation',
          lang: 'ts',
          code: 'export const addComment = mutation({\n  args: { postId: v.id("posts"), body: v.string() },\n  handler: async (context, { postId, body }) => {\n    const user = await requireUser(context);\n    await context.db.insert("comments", { postId, body, author: user._id });\n    // Atomic with the insert — the count can never drift.\n    // (Fine for moderate write rates on a single post; shard if it\'s hot.)\n    const post = await context.db.get(postId);\n    if (!post) throw new ConvexError("No post");\n    await context.db.patch(postId, { commentCount: post.commentCount + 1 });\n  },\n});'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Reads cause conflicts, not just writes',
          text: 'A mutation that does `.collect()` on a large range has a large read set. *Any* concurrent insert into that range conflicts with it. Keep mutation read sets narrow (index-bounded, `take`/`first`), and move "scan everything" work into paginated background jobs.'
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Keep high-churn fields out of widely-read documents',
          text: 'If `users` holds both `name` (read by every message list) and `lastSeen` (written every 10 s), every heartbeat invalidates every query that read that user. Split volatile fields into their own table (e.g. `presence`) so the invalidation scope matches the data.'
        }
      ]
    },
    {
      id: 'pt-actions',
      title: 'Actions: thin shells around mutations',
      blocks: [
        {
          type: 'p',
          text: "Actions aren't transactional. Each `context.runQuery`/`context.runMutation` inside one is its *own* transaction at its *own* timestamp. Two sequential `runQuery` calls can see different database states, and data can change between a `runQuery` and the following `runMutation`."
        },
        {
          type: 'code',
          title: '❌ Spot the bug — check-then-act across transactions',
          lang: 'ts',
          code: 'export const redeem = action({\n  args: { code: v.string() },\n  handler: async (context, { code }) => {\n    const coupon = await context.runQuery(internal.coupons.get, { code });\n    if (coupon.used) throw new Error("Already used");\n    // ⚠ another request can redeem it right here\n    await context.runMutation(internal.coupons.markUsed, { code });\n    await context.runMutation(internal.wallet.credit, { amount: coupon.value });\n  },\n});',
          note: 'Race: two concurrent calls both read `used=false`, and both credit the wallet. The coupon check and the credit are also separate transactions, so a crash between them leaves a half-done state.'
        },
        {
          type: 'code',
          title: '✅ Fixed — one mutation owns the invariant',
          lang: 'ts',
          code: 'export const redeem = mutation({\n  args: { code: v.string() },\n  handler: async (context, { code }) => {\n    const user = await requireUser(context);\n    const coupon = await context.db.query("coupons")\n      .withIndex("by_code", (range) => range.eq("code", code)).unique();\n    if (!coupon || coupon.used) throw new ConvexError("Invalid coupon");\n    await context.db.patch(coupon._id, { used: true, usedBy: user._id });\n    await creditWallet(context, user._id, coupon.value);   // plain TS helper, same txn\n    // Need a side effect (send email)? Schedule it — it commits with this txn:\n    await context.scheduler.runAfter(0, internal.email.couponRedeemed, { userId: user._id });\n  },\n});',
          note: 'Serializable OCC guarantees only one of two concurrent redeems commits; the other retries, sees `used=true`, and throws.'
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Helpers, not context.runQuery, inside mutations and queries',
          text: 'Inside a query or mutation, share logic as plain TypeScript functions that take `context` (e.g. `async function creditWallet(context: MutationCtx, ...)`). `context.runQuery`/`context.runMutation` from a mutation work, but they add overhead (a separate function invocation with its own arg validation) and buy you nothing. Use `context.runMutation` from actions, and use sub-transactions only when you want a partial rollback boundary.'
        },
        {
          type: 'callout',
          kind: 'analogy',
          title: 'The action sandwich',
          text: 'Mutation (record intent, schedule) → action (talk to the outside world) → mutation (record the result). Put all decisions that depend on database state in the mutations. The action is a thin, idempotent pipe. If an action needs several pieces of data, fetch them with **one** internal query, so you get one consistent snapshot.'
        }
      ]
    },
    {
      id: 'pt-migrations',
      title: 'Schema evolution & migrations',
      blocks: [
        {
          type: 'p',
          text: "Convex enforces the schema on push: if existing data doesn't match a new `defineSchema`, the deploy fails. That makes changes a three-phase process, **widen → migrate → narrow**:"
        },
        {
          type: 'flow',
          title: 'Widen → migrate → narrow (renaming a field)',
          height: 260,
          nodes: [
            {
              id: 'w',
              label: '1. Widen schema',
              sub: 'v.optional(new field)',
              x: 20,
              y: 90,
              w: 200,
              tone: 'yellow',
              code: ['values.validators', 'cli.push']
            },
            {
              id: 'c',
              label: '2. Dual-write code',
              sub: 'write both shapes',
              x: 270,
              y: 90,
              w: 200,
              tone: 'plain',
              code: ['server.dbWriter']
            },
            {
              id: 'm',
              label: '3. Backfill',
              sub: 'migrations component',
              x: 520,
              y: 90,
              w: 200,
              tone: 'purple'
            },
            {
              id: 'n',
              label: '4. Narrow schema',
              sub: 'drop old field',
              x: 770,
              y: 90,
              w: 210,
              tone: 'red',
              code: ['values.validators', 'cli.push']
            }
          ],
          edges: [
            {
              id: 'a',
              from: 'w',
              to: 'c',
              label: 'deploy',
              code: ['cli.push']
            },
            {
              id: 'b',
              from: 'c',
              to: 'm',
              label: 'run'
            },
            {
              id: 'd',
              from: 'm',
              to: 'n',
              label: 'verify',
              code: ['values.validators']
            }
          ],
          steps: [
            {
              title: 'Widen',
              text: 'Add the new field as v.optional(...), or make the type a v.union(old, new). The push succeeds because all existing documents still validate.',
              nodes: ['w'],
              edges: []
            },
            {
              title: 'Make code handle both',
              text: 'Deploy readers that accept both shapes, and writers that write the new shape. New documents are now correct.',
              nodes: ['w', 'c'],
              edges: ['a']
            },
            {
              title: 'Backfill in batches',
              text: "Run a paginated internalMutation (or @convex-dev/migrations) that converts N docs per transaction and schedules the next batch. It's resumable, stays within transaction limits, and doesn't hold locks.",
              nodes: ['c', 'm'],
              edges: ['b']
            },
            {
              title: 'Narrow',
              text: 'Once every document is migrated, make the field required and remove the old one. The push validates all existing data against the schema, so it fails safely if you missed any.',
              nodes: ['m', 'n'],
              edges: ['d']
            }
          ]
        },
        {
          type: 'code',
          title: '@convex-dev/migrations',
          lang: 'ts',
          code: 'import { Migrations } from "@convex-dev/migrations";\nimport { components } from "./_generated/api";\nexport const migrations = new Migrations<DataModel>(components.migrations);\n\nexport const setDefaultRole = migrations.define({\n  table: "users",\n  migrateOne: async (context, user) => {\n    if (user.role === undefined) await context.db.patch(user._id, { role: "member" });\n  },\n});\n// npx convex run migrations:run \'{"fn": "migrations:setDefaultRole"}\''
        }
      ]
    },
    {
      id: 'pt-testing',
      title: 'Testing with convex-test',
      blocks: [
        {
          type: 'p',
          text: '`convex-test` runs your functions against an in-memory mock of the Convex backend in Vitest (use the `edge-runtime` environment). It enforces the schema, supports auth via `withIdentity`, and runs scheduled functions with fake timers. For end-to-end fidelity you can also test against a local open-source backend.'
        },
        {
          type: 'code',
          title: 'convex/notes.test.ts',
          lang: 'ts',
          code: 'import { convexTest } from "convex-test";\nimport { expect, test } from "vitest";\nimport { api } from "./_generated/api";\nimport schema from "./schema";\n\ntest("only the owner can delete", async () => {\n  const backend = convexTest(schema);\n  const alice = backend.withIdentity({ subject: "alice", tokenIdentifier: "x|alice" });\n  const bob = backend.withIdentity({ subject: "bob", tokenIdentifier: "x|bob" });\n\n  await alice.mutation(api.users.store, {});\n  await bob.mutation(api.users.store, {});\n  const id = await alice.mutation(api.notes.create, { body: "hi" });\n\n  await expect(bob.mutation(api.notes.deleteNote, { id })).rejects.toThrow();\n  await alice.mutation(api.notes.deleteNote, { id });\n  expect(await alice.query(api.notes.mine, {})).toEqual([]);\n});\n\ntest("scheduled email", async () => {\n  vi.useFakeTimers();\n  const backend = convexTest(schema);\n  await backend.mutation(api.orders.placeOrder, { products: [] });\n  await backend.finishAllScheduledFunctions(vi.runAllTimers);\n  // assert on side-effect tables...\n});'
        }
      ]
    },
    {
      id: 'pt-types',
      title: 'TypeScript power moves',
      blocks: [
        {
          type: 'code',
          title: "Types you'll use daily",
          lang: 'ts',
          code: 'import { Doc, Id, DataModel } from "./_generated/dataModel";\nimport { QueryCtx, MutationCtx, ActionCtx } from "./_generated/server";\nimport { FunctionReturnType, FunctionArgs } from "convex/server";\nimport { Infer, v } from "convex/values";\n\ntype Message = Doc<"messages">;               // full doc incl. _id, _creationTime\ntype MessageId = Id<"messages">;               // branded string, table-checked\n\n// Share validators between schema, args and the client:\nexport const status = v.union(v.literal("todo"), v.literal("doing"), v.literal("done"));\nexport type Status = Infer<typeof status>;     // "todo" | "doing" | "done"\n\n// Client-side types derived from server functions:\ntype ListResult = FunctionReturnType<typeof api.messages.list>;\ntype ListInput = FunctionArgs<typeof api.messages.list>;\n\n// Helpers typed by context:\nexport async function requireUser(context: QueryCtx | MutationCtx) { /* ... */ }'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'End-to-end types without codegen drift',
          text: '`npx convex dev` regenerates `_generated/api.d.ts` and `dataModel.d.ts` from your actual function exports and schema. Rename an argument and every client call site fails typechecking immediately. The validators enforce the same contract at runtime.'
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Circular inference',
          text: 'An action that returns the result of `context.runQuery(internal.x.y)` from the same module can produce "implicitly has type any" errors, because TypeScript can\'t infer through the generated `api` cycle. Add an explicit return type annotation (or a `returns` validator) to the handler.'
        }
      ]
    },
    {
      id: 'pt-perf',
      title: 'Performance budgeting',
      blocks: [
        {
          type: 'compare',
          caption: 'Approximate limits to design around (check docs — they evolve)',
          head: ['Resource', 'Approx. limit', 'Design implication'],
          rows: [
            ['Query/mutation user-code time', '~1 s', 'Do heavy compute in actions; keep transactions small'],
            ['Action duration', '~10 min', 'Chunk long work; checkpoint progress in the database'],
            ['Docs scanned per transaction', '~32k', 'Index-bound every read; paginate'],
            ['Data read per transaction', '~16 MiB', "Don't .collect() blobs; store files in _storage"],
            ['Docs written per transaction', '~16k (approx.)', 'Batch migrations across transactions'],
            ['Document size', '1 MiB', 'Split large payloads; arrays ≤ 8192 elements'],
            ['Function args / return', '~16 MiB / ~8 MiB', 'Upload URLs for files']
          ]
        },
        {
          type: 'list',
          items: [
            '**Cache-friendly queries**: keep args stable (don\'t pass `Date.now()` as an arg every render; round it, or use a scheduled "tick" document). Every distinct args tuple is a separate cache entry and subscription.',
            "**Don't read time in queries** for \"expired\" filtering. `Date.now()` in a query is frozen per execution and isn't tracked, so the result won't update when time passes. Store an `expired` flag via a scheduled mutation instead.",
            '**Parallelize reads** in one function: `await Promise.all(ids.map(id => context.db.get(id)))`.',
            '**Skip queries** client-side with `useQuery(api.x, cond ? args : "skip")` instead of returning early on the server.',
            '**Watch the dashboard**: per-function execution time, documents read and cache hit rate show you where to add an index.'
          ]
        },
        {
          type: 'code',
          title: '❌ Spot the bug — a query that never updates',
          lang: 'ts',
          code: 'export const activeSessions = query({\n  args: {},\n  handler: async (context) => {\n    const now = Date.now();\n    return (await context.db.query("sessions").collect())\n      .filter((session) => session.expiresAt > now);\n  },\n});',
          note: 'The result only changes when a `sessions` document changes, not as time passes, because time isn\'t part of the read set. It\'s also a full scan. Fix: index on `expiresAt`, have a scheduled mutation flip `active=false` at expiry, and query `withIndex("by_active", q => q.eq("active", true))`.'
        }
      ]
    },
    {
      id: 'pt-checklist',
      title: 'Production checklist',
      blocks: [
        {
          type: 'list',
          ordered: true,
          items: [
            'Every public function has `args` (and ideally `returns`) validators.',
            'Every public function checks identity and ownership. Server-only work is `internal*`.',
            'No `.filter()` on large tables, no unbounded `.collect()`. Indexes match your query shapes.',
            'Hot counters are sharded or use aggregate. Volatile fields live in separate documents.',
            'External side effects only in actions, kicked off by `scheduler.runAfter` from mutations, and idempotent.',
            'Webhooks verify signatures and upsert idempotently by event ID.',
            'The schema is defined and strict. Migrations follow widen → migrate → narrow.',
            'Secrets are in env vars (separate dev/prod values). The prod deploy key lives only in your build pipeline.',
            '`convex-test` suites cover authz edge cases, plus a build pipeline step that runs `npx convex deploy --cmd ...`.',
            'Backups scheduled, log streaming / exception reporting configured, preview deployments for pull requests.'
          ]
        }
      ]
    },
    {
      id: 'pt-quiz',
      title: 'Patterns — terms & checks',
      blocks: [
        {
          type: 'keyterms',
          terms: [
            {
              term: 'internal function',
              def: 'internalQuery/Mutation/Action. Not exposed to clients; callable only via internal.* refs, the scheduler, crons or the CLI.'
            },
            {
              term: 'ConvexError',
              def: 'Error whose data is delivered to the client intact. Plain Errors are redacted in prod.'
            },
            {
              term: 'customQuery / customMutation',
              def: 'convex-helpers wrappers that inject context (user, a database wrapped with row-level rules) and args into many functions.'
            },
            {
              term: 'Hot document',
              def: 'A doc read and written by many concurrent mutations, which causes OCC retries and conflicts.'
            },
            {
              term: 'Sharded counter',
              def: 'A counter split over N docs; writes pick a shard, reads sum all of them.'
            },
            {
              term: 'Aggregate component',
              def: 'Document-backed B-tree giving O(log n) count, sum, rank and offset.'
            },
            {
              term: 'Widen → migrate → narrow',
              def: 'Safe schema evolution sequence enforced by schema validation on push.'
            },
            {
              term: 'convex-test',
              def: 'In-memory Convex mock for Vitest, with auth and scheduled-function support.'
            },
            {
              term: 'Infer<typeof v>',
              def: 'Derive a TypeScript type from a validator, giving one source of truth.'
            },
            {
              term: '"skip"',
              def: 'Pass instead of args to useQuery to not subscribe at all.'
            }
          ]
        }
      ]
    },
    {
      id: 'pt-cheatsheet',
      title: 'Expert cheat sheet — the whole course on one page',
      blocks: [
        {
          type: 'callout',
          kind: 'analogy',
          title: 'The one-sentence model',
          text: "Convex is a transaction log with indexes, plus deterministic TypeScript functions that read it at a snapshot. Every query's read set is recorded as index ranges, so the server knows exactly which results each commit invalidates and pushes new ones over a WebSocket."
        },
        {
          type: 'compare',
          caption: 'Function types',
          head: ['', 'query', 'mutation', 'action', 'httpAction'],
          rows: [
            [
              'database access',
              'read (context.db)',
              'read + write (context.db)',
              'via runQuery/runMutation',
              'via runQuery/runMutation'
            ],
            ['Transaction', 'snapshot read', 'serializable OCC, auto-retry', 'none', 'none'],
            ['Deterministic', 'yes', 'yes', 'no', 'no'],
            ['fetch / side effects', 'no', 'no', 'yes', 'yes'],
            ['Reactive / cached', 'yes / yes', 'n/a', 'no', 'no'],
            ['Runtime', 'V8 isolate', 'V8 isolate', "V8 or Node ('use node')", 'V8'],
            [
              'Called from',
              'client, runQuery',
              'client, runMutation, scheduler',
              'client, runAction, scheduler',
              'HTTP on .convex.site'
            ],
            ['Retries', 'n/a', 'exactly-once semantics', 'at most once', 'n/a']
          ]
        },
        {
          type: 'compare',
          caption: 'Core internals',
          head: ['Concept', 'What to remember'],
          rows: [
            [
              'Storage',
              'Append-only log of document revisions + index entries keyed by (index, key, ts) in a persistence layer (SQLite / Postgres / MySQL). MVCC, so reads happen at a timestamp.'
            ],
            ['Documents', '_id (encodes table) + _creationTime; JSON-like values incl. int64, bytes; ≤ 1 MiB.'],
            [
              'Indexes',
              'Ordered keys; every index implicitly ends with _creationTime, _id. withIndex = range seek; filter = scan.'
            ],
            [
              'Transactions',
              'Begin timestamp → record read set (index ranges) + write set → committer checks for conflicting writes since begin → commit at new ts or retry.'
            ],
            ['Isolation', 'Serializable (strictly). Queries see one consistent snapshot.'],
            [
              'Determinism',
              'Seeded Math.random, frozen Date.now, no fetch in queries/mutations, so safe to retry and cache.'
            ],
            [
              'Subscriptions',
              'Each active query has a read set; each commit write set is intersected; overlaps → re-run → push diff in a Transition.'
            ],
            [
              'Client',
              'One WebSocket; query set versioned; Transition messages move all queries to a new timestamp atomically.'
            ],
            [
              'Read-your-writes',
              'A mutation promise resolves only after the client has received a Transition at or after the mutation commit ts.'
            ],
            [
              'Optimistic updates',
              'Local overlay on the query cache, dropped and replaced when the server result arrives.'
            ],
            ['Ordering', "A single client's mutations execute in the order sent."],
            ['Caching', 'Results keyed by (fn, args, identity), valid until a write intersects their read set.']
          ]
        },
        {
          type: 'compare',
          caption: 'Feature → mechanism',
          head: ['Feature', 'Built from'],
          rows: [
            ['Scheduler / crons', 'Rows in _scheduled_functions written transactionally; executor runs due jobs'],
            ['File storage', 'Blob store + _storage metadata rows; upload URLs bypass functions'],
            ['Auth', 'OIDC JWT verified on the socket; identity in context.auth and in the cache key'],
            ['Text search', 'Transactional inverted index (searchIndex); reactive'],
            ['Vector search', 'ANN index queried in actions; docs fetched via query'],
            ['HTTP', 'httpRouter on .convex.site → httpAction → runMutation'],
            ['Components', 'Namespaced tables/functions inside the same transaction log'],
            ['Pagination', 'Per-page subscriptions with pinned end cursors']
          ]
        },
        {
          type: 'code',
          title: 'Golden template',
          lang: 'ts',
          code: 'export const renameProject = mutation({\n  args: { id: v.id("projects"), name: v.string() },   // 1. validate\n  returns: v.null(),\n  handler: async (context, { id, name }) => {\n    const user = await requireUser(context);              // 2. authenticate\n    const project = await context.db.get(id);\n    if (project?.ownerId !== user._id) throw new ConvexError("Forbidden"); // 3. authorize\n    await context.db.patch(id, { name });                // 4. narrow, index-bound writes\n    await context.scheduler.runAfter(0, internal.side.effect, { id }); // 5. side effects after commit\n    return null;\n  },\n});'
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Ten commandments',
          text: '1. Validate args. 2. Auth in every public fn. 3. internal* for server-only. 4. withIndex, not filter. 5. Bound every read. 6. Invariants live in one mutation. 7. Side effects in actions, scheduled from mutations. 8. Shard hot writes. 9. Model time as data. 10. Widen → migrate → narrow.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: "An action reads the stock level with one internal query, checks that at least three units remain, then calls an internal mutation to take three. What's wrong?",
          options: [
            'Nothing, actions are transactional',
            'The check and the update are separate transactions, so concurrent calls can oversell',
            'Actions cannot call mutations',
            'It will deadlock'
          ],
          answer: 1,
          explain:
            'Each query or mutation an action calls is its own transaction. Put the check and the update in one mutation; OCC then serializes concurrent orders.',
          conceptId: 'public-function-hardening'
        },
        {
          type: 'check',
          q: "A 'likes' counter on a viral post gets thousands of writes per second and mutations start failing. Best fix?",
          options: [
            'Increase the mutation timeout',
            'Move the increment into an action',
            'Shard the counter across N docs (or use the sharded-counter component)',
            'Use .filter() instead of withIndex'
          ],
          answer: 2,
          explain:
            "The failures are OCC conflicts on one hot document. Spreading writes across shards removes most conflicts. Actions would lose atomicity, and timeouts don't affect conflicts.",
          conceptId: 'public-function-hardening'
        },
        {
          type: 'check',
          q: 'Which query result updates automatically when a matching new row is inserted, but NOT when the wall-clock time passes?',
          options: [
            'One that filters with Date.now()',
            'None, Convex tracks time',
            'Both cases update automatically',
            'Only paginated queries update'
          ],
          answer: 0,
          explain:
            "Read sets are made of index ranges over data. Date.now() is frozen per execution and isn't tracked. Model time-dependent state as data written by scheduled mutations.",
          conceptId: 'counter-sharding'
        },
        {
          type: 'check',
          q: 'You need to rename field `title` to `name` on 2M documents. Correct sequence?',
          options: [
            'Edit schema to `name`, deploy, done',
            'Widen (optional name), dual-write, batched backfill, then narrow (required name, drop title)',
            'Export, edit JSON, re-import in prod',
            'One mutation that patches all 2M docs'
          ],
          answer: 1,
          explain:
            'Schema validation rejects the direct change, and one mutation would blow transaction limits. Widen → migrate in batches → narrow is the safe, online path.',
          conceptId: 'counter-sharding'
        },
        {
          type: 'check',
          q: 'Inside a mutation, how should you reuse logic from another mutation?',
          options: [
            'context.runMutation(api.other.fn) always',
            'Call a plain TypeScript helper that takes context',
            'Schedule it with runAfter(0)',
            'Use an HTTP action'
          ],
          answer: 1,
          explain:
            'Plain helpers run in the same transaction with no extra invocation overhead. Scheduling would make it non-atomic. context.runMutation works but adds overhead; save it for actions.',
          conceptId: 'staged-migration'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['public-function-hardening', 'counter-sharding', 'staged-migration'],
  glossary: []
};
