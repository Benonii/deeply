import type { ModulePack } from '../../../courseSchema';

export const databaseModule: ModulePack = {
  id: 'database',
  n: 3,
  title: 'The Database & Indexes',
  kicker: 'Data model',
  minutes: 40,
  summary:
    'Documents, IDs, schemas and validators; indexes as sorted key spaces; withIndex vs filter; read sets as ranges; pagination internals; modeling relations.',
  sections: [
    {
      id: 'model',
      title: 'A document-relational database',
      blocks: [
        {
          type: 'p',
          text: 'Convex stores **documents** (JSON-like objects with Convex value types) in**tables**. Like a document database, documents are nested and schema-flexible. Like a relational database, you model relationships with IDs across tables, there is no expectation that you denormalize everything into one tree, and every transaction is serializable across all tables.'
        },
        {
          type: 'keyterms',
          terms: [
            {
              term: '_id',
              def: 'Every document\'s primary key, type `Id<"table">`. A string that encodes the table and an internal ID, plus a checksum. It is globally unique and stable for the document\'s life.'
            },
            {
              term: '_creationTime',
              def: 'Milliseconds since epoch (a float) assigned at insert. Immutable. Implicitly the last column of every index, which gives every index a deterministic total order.'
            },
            {
              term: 'Table',
              def: 'Created lazily on first insert, or declared in schema.ts. Has a table number internally; IDs are only valid for their own table.'
            },
            {
              term: 'Index',
              def: 'An ordered list of field values (a B-tree-like sorted key space) maintained transactionally with each write.'
            },
            {
              term: 'System tables',
              def: 'Tables prefixed with `_` (e.g. `_storage`, `_scheduled_functions`) managed by Convex and readable via `context.db.system`.'
            }
          ]
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'How IDs work',
          text: 'An ID isn\'t a random identifier you can point anywhere. It encodes which table it belongs to (by internal table number) plus the per-document internal ID, with a checksum. That\'s why `context.db.get(id)` needs no table name, and why `v.id("users")` can reject an ID from `"posts"` at the validator level. Use` context.db.normalizeId("users", str)` to safely turn an untrusted string into an ID (or null).'
        }
      ]
    },
    {
      id: 'schema',
      title: 'schema.ts and validators',
      blocks: [
        {
          type: 'code',
          title: 'convex/schema.ts',
          lang: 'ts',
          code: 'import { defineSchema, defineTable } from "convex/server";\nimport { v } from "convex/values";\n\nexport default defineSchema({\n  users: defineTable({\n    name: v.string(),\n    tokenIdentifier: v.string(),\n    plan: v.union(v.literal("free"), v.literal("pro")),\n  }).index("by_token", ["tokenIdentifier"]),\n\n  posts: defineTable({\n    author: v.id("users"),\n    status: v.union(v.literal("draft"), v.literal("live")),\n    title: v.string(),\n    body: v.string(),\n    tags: v.optional(v.array(v.string())),\n    meta: v.object({ views: v.number(), pinned: v.boolean() }),\n  })\n    .index("by_author_status", ["author", "status"])\n    .searchIndex("search_body", { searchField: "body", filterFields: ["status"] }),\n\n  // Many-to-many join table\n  postLikes: defineTable({ post: v.id("posts"), user: v.id("users") })\n    .index("by_post", ["post"])\n    .index("by_user_post", ["user", "post"]),\n});'
        },
        {
          type: 'compare',
          caption: 'The validator vocabulary',
          head: ['Validator', 'TypeScript type', 'Notes'],
          rows: [
            ['`v.string() / v.number() / v.boolean()`', 'string / number / boolean', 'number is float64'],
            ['`v.int64()`', 'bigint', 'true 64-bit ints'],
            ['`v.null()`', 'null', 'distinct from undefined'],
            ['`v.id("t")`', 'Id<"t">', 'checks table membership'],
            [
              '`v.array(x) / v.object({…}) / v.record(k, x)`',
              'T[] / {...} / Record',
              'arrays and objects have size limits'
            ],
            ['`v.union(...) / v.literal(x)`', 'A | B / literal', 'discriminated unions work great'],
            ['`v.optional(x)`', 'x | undefined (field may be absent)', 'only meaningful as an object field'],
            ['`v.bytes()`', 'ArrayBuffer', 'small binary; use file storage for big'],
            ['`v.any()`', 'any', 'escape hatch']
          ]
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Schema is optional, then enforced',
          text: 'Without a schema, Convex infers one from your data (visible in the dashboard). Once you define one,` defineSchema` has `schemaValidation: true` by default: every write is validated, *and*every push is checked against the existing data. A push that would make existing documents invalid is rejected, so the schema is a true invariant.'
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Adding a required field to a populated table',
          text: 'Push 1: add it as `v.optional(...)`. Run a migration to backfill it in batches. Push 2: make it required. The second push validates every document and succeeds only once the backfill is complete.'
        }
      ]
    },
    {
      id: 'indexes',
      title: 'Indexes: the only way to make a query fast',
      blocks: [
        {
          type: 'p',
          text: 'Convex has **no query planner**. A query either names an index with `withIndex` or scans the default `by_creation_time` order. This is a deliberate choice: performance is visible in the code and never changes because a planner changed its mind under load.'
        },
        {
          type: 'compare',
          caption: 'by_author_status keys (author, status, _creationTime, _id), sorted ascending',
          head: ['author', 'status', '_creationTime', 'In eq(author).eq(status)', 'Also in .gt(_creationTime, 6)'],
          rows: [
            ['ada', 'draft', '3', 'no', 'no'],
            ['ada', 'draft', '11', 'no', 'no'],
            ['ada', 'live', '6', 'yes', 'no'],
            ['ada', 'live', '9', 'yes', 'yes'],
            ['ada', 'live', '12', 'yes', 'yes'],
            ['grace', 'draft', '7', 'no', 'no'],
            ['grace', 'live', '1', 'no', 'no'],
            ['grace', 'live', '5', 'no', 'no'],
            ['grace', 'live', '10', 'no', 'no'],
            ['linus', 'draft', '2', 'no', 'no']
          ]
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'The withIndex grammar',
          text: 'Inside `withIndex(name, q => …)` you may write: zero or more `.eq` on the index fields*in order*, then optionally one lower bound (`.gt`/`.gte`) and/or one upper bound (`.lt`/`.lte`) on the *next* field. That always describes one contiguous range. You cannot skip a field or put equality after a range.'
        },
        {
          type: 'compare',
          caption: "Twelve posts, five ways to ask for Ada's live posts",
          head: ['Query', 'Index used', 'Index entries scanned (read set)', 'Documents returned'],
          rows: [
            ['`.filter()` only on author and status', '`by_creation_time`', '12', '3'],
            ['`withIndex` eq(author)', '`by_author_status`', '5', '5'],
            ['`withIndex` eq(author).eq(status)', '`by_author_status`', '3', '3'],
            ['`withIndex` eq(author).eq(status).gt(_creationTime, 6)', '`by_author_status`', '2', '2'],
            ['`withIndex` eq(author) plus `.filter()` on status', '`by_author_status`', '5', '3']
          ]
        },
        {
          type: 'p',
          text: 'The index range is contiguous in sort order. `.filter()` never shrinks the range: it only drops documents after they have been read. Moving a condition from `.filter` into `withIndex` shrinks both the read set (fewer invalidations) and the cost.'
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Why the read set is a range, not a list of documents',
          text: "A query that read `by_channel = X` must be invalidated when a *new* message is inserted into channel X, and that document didn't exist when the query ran. So Convex records the index *key range*scanned, not the doc IDs it returned. Any later write whose index key falls in the range is a conflict (for mutations) or an invalidation (for subscriptions). A wide scan with `.filter` records a wide range, so unrelated writes invalidate it too."
        }
      ]
    },
    {
      id: 'query-api',
      title: 'The query builder, end to end',
      blocks: [
        {
          type: 'code',
          title: 'Reading data',
          lang: 'ts',
          code: '// Point read by ID (no index needed)\nconst post = await context.db.get(postId);                     // Doc | null\n\n// Range read via index, newest first, bounded\nconst recent = await context.db.query("posts")\n  .withIndex("by_author_status", (range) => range.eq("author", userId).eq("status", "live"))\n  .order("desc")\n  .take(20);\n\n// Exactly one (throws if >1), or null\nconst me = await context.db.query("users")\n  .withIndex("by_token", (range) => range.eq("tokenIdentifier", id.tokenIdentifier))\n  .unique();\n\n// First match, or null\nconst latest = await context.db.query("posts").order("desc").first();\n\n// Streaming with for-await (stops reading when you break)\nfor await (const post of context.db.query("posts").withIndex("by_author_status", (range) => range.eq("author", userId))) {\n  if (post.meta.pinned) { found = post; break; }\n}\n\n// Writing (mutations only)\nconst id = await context.db.insert("posts", { ... });\nawait context.db.patch(id, { title: "New" });    // shallow merge; set field to undefined to remove\nawait context.db.replace(id, { ...whole doc });  // full replace\nawait context.db.delete(id);'
        },
        {
          type: 'compare',
          caption: 'Terminal operations',
          head: ['Method', 'Returns', 'Reads', 'Use when'],
          rows: [
            ['`.collect()`', 'all in range', 'whole range', 'range is known to be small'],
            ['`.take(n)`', 'first n', '≈ n (+ filtered-out)', 'bounded lists'],
            ['`.first()`', 'one or null', 'until first match', 'latest / any'],
            ['`.unique()`', 'one or null; throws on >1', 'up to 2', 'lookups by unique key'],
            ['`.paginate(opts)`', '{ page, isDone, continueCursor }', 'one page', 'infinite lists']
          ]
        }
      ]
    },
    {
      id: 'pagination',
      title: 'Pagination: cursors and reactive page boundaries',
      blocks: [
        {
          type: 'p',
          text: '`.paginate({ numItems, cursor })` returns a page plus an opaque `continueCursor`encoding a position in the index. The interesting part is how this stays *reactive* without pages shifting as data is inserted.'
        },
        {
          type: 'flow',
          title: 'usePaginatedQuery under the hood',
          height: 340,
          nodes: [
            {
              id: 'hook',
              label: 'usePaginatedQuery',
              sub: 'loadMore(20)',
              x: 20,
              y: 140,
              w: 180,
              tone: 'yellow',
              code: ['client.usePaginatedQuery']
            },
            {
              id: 'p1',
              label: 'Page 1 query',
              sub: 'cursor=null',
              x: 290,
              y: 30,
              code: ['server.paginate']
            },
            {
              id: 'p2',
              label: 'Page 2 query',
              sub: 'cursor=c1',
              x: 290,
              y: 140,
              code: ['server.paginate']
            },
            {
              id: 'p3',
              label: 'Page 3 query',
              sub: 'cursor=c2',
              x: 290,
              y: 250,
              code: ['server.paginate']
            },
            {
              id: 'idx',
              label: 'Index',
              sub: 'by_channel desc',
              x: 580,
              y: 140,
              tone: 'red',
              code: ['db.indexRange', 'persistence.sqliteScan', 'server.indexRange']
            },
            {
              id: 'ins',
              label: 'New insert',
              sub: 'lands in page 1 range',
              x: 810,
              y: 30,
              tone: 'purple',
              code: ['server.dbWriter', 'db.writes']
            }
          ],
          edges: [
            {
              id: 'h1',
              from: 'hook',
              to: 'p1',
              code: ['client.usePaginatedQuery']
            },
            {
              id: 'h2',
              from: 'hook',
              to: 'p2',
              code: ['client.usePaginatedQuery']
            },
            {
              id: 'h3',
              from: 'hook',
              to: 'p3',
              code: ['client.usePaginatedQuery']
            },
            {
              id: '1i',
              from: 'p1',
              to: 'idx',
              code: ['server.paginate', 'db.indexRange']
            },
            {
              id: '2i',
              from: 'p2',
              to: 'idx',
              code: ['server.paginate', 'db.indexRange']
            },
            {
              id: '3i',
              from: 'p3',
              to: 'idx',
              code: ['server.paginate', 'db.indexRange']
            },
            {
              id: 'ins-idx',
              from: 'ins',
              to: 'idx',
              code: ['db.committer', 'persistence.sqliteWrite']
            },
            {
              id: 'idx-1',
              from: 'idx',
              to: 'p1',
              label: 'invalidate',
              code: ['db.subscriptionMatch', 'db.readSet']
            }
          ],
          steps: [
            {
              title: 'Each page is its own subscription',
              text: 'The hook subscribes to the same query function once per loaded page, each with a different cursor argument. They are all regular reactive queries.',
              nodes: ['hook', 'p1', 'p2', 'p3'],
              edges: ['h1', 'h2', 'h3']
            },
            {
              title: 'First run: page boundaries are discovered',
              text: 'Page 1 reads 20 items from the start of the range and returns continueCursor c1 (the key after its last item). Page 2 starts at c1, and so on.',
              nodes: ['p1', 'p2', 'idx'],
              edges: ['1i', '2i']
            },
            {
              title: 'Boundaries are pinned',
              text: 'On re-runs, a page reads exactly from its start cursor to the end cursor it returned before (Convex passes the previous end as an internal bound). Each page covers a fixed key range, not "20 items".',
              nodes: ['p1', 'p2', 'p3', 'idx'],
              edges: ['1i', '2i', '3i']
            },
            {
              title: "Insert into page 1's range",
              text: "A new message lands in page 1's key range. Only page 1's read set intersects, so only page 1 re-runs.",
              nodes: ['ins', 'idx', 'p1'],
              edges: ['ins-idx', 'idx-1']
            },
            {
              title: 'Page grows instead of shifting',
              text: 'Page 1 now returns 21 items. Nothing is duplicated into page 2 or skipped. The concatenated list stays gap-free and consistent.',
              nodes: ['p1', 'hook'],
              edges: ['h1']
            },
            {
              title: 'Splitting large pages',
              text: 'If a page grows too big, the server can signal that it should be split, and the client re-fetches it as two pages. That keeps reactive pages bounded.',
              nodes: ['p1', 'hook']
            }
          ]
        },
        {
          type: 'code',
          title: 'Paginated query + hook',
          lang: 'ts',
          code: '// convex/messages.ts\nimport { paginationOptsValidator } from "convex/server";\nexport const page = query({\n  args: { channel: v.id("channels"), paginationOpts: paginationOptsValidator },\n  handler: (context, input) =>\n    context.db.query("messages")\n      .withIndex("by_channel", (range) => range.eq("channel", input.channel))\n      .order("desc")\n      .paginate(input.paginationOpts),\n});\n\n// React\nconst { results: messages, status, loadMore } = usePaginatedQuery(\n  api.messages.page, { channel }, { initialNumItems: 25 },\n);\n// status: "LoadingFirstPage" | "CanLoadMore" | "LoadingMore" | "Exhausted"'
        }
      ]
    },
    {
      id: 'relations',
      title: 'Modeling relations',
      blocks: [
        {
          type: 'p',
          text: 'There is no `JOIN`. You join in code, which is fast because function and data are co-located and every `context.db.get` is a cheap indexed point read inside the same snapshot.'
        },
        {
          type: 'code',
          title: 'One-to-many and many-to-many joins in code',
          lang: 'ts',
          code: 'export const feed = query({\n  args: { channel: v.id("channels") },\n  handler: async (context, { channel }) => {\n    const messages = await context.db.query("messages")\n      .withIndex("by_channel", (range) => range.eq("channel", channel))\n      .order("desc").take(50);\n    // N+1 is fine here: parallel point reads, same transaction snapshot\n    return Promise.all(messages.map(async (message) => ({\n      ...message,\n      author: await context.db.get(message.author),\n    })));\n  },\n});\n\n// many-to-many: posts <-> users via postLikes\nconst likes = await context.db.query("postLikes")\n  .withIndex("by_post", (range) => range.eq("post", postId)).take(100);\nconst likers = await Promise.all(likes.map((like) => context.db.get(like.user)));'
        },
        {
          type: 'compare',
          caption: 'Choosing a shape',
          head: ['Relationship', 'Recommended', 'Avoid'],
          rows: [
            [
              '1 : few (bounded, e.g. ≤ ~10s)',
              'Array of IDs or embedded objects on parent',
              'Unbounded arrays (doc size limit, hot doc)'
            ],
            ['1 : many', 'Child table with v.id(parent) + index on it', 'Array of child IDs on parent'],
            ['many : many', 'Join table with indexes on both sides', 'Arrays on both sides'],
            [
              'Counts / aggregates',
              'Maintain a counter doc, sharded counter, or Aggregate component',
              '.collect().length on every read'
            ]
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Arrays inside documents are not indexed',
          text: 'You can\'t `withIndex` on "array contains X". If you need to look up by tag, use a` postTags` join table indexed by tag (or a search index\'s filter fields).'
        }
      ]
    },
    {
      id: 'writes',
      title: 'How writes and index maintenance happen',
      blocks: [
        {
          type: 'flow',
          title: 'context.db.patch → durable, indexed, visible',
          height: 300,
          nodes: [
            {
              id: 'h',
              label: 'Handler',
              sub: 'context.db.patch(id, …)',
              x: 20,
              y: 120,
              tone: 'purple',
              code: ['server.dbWriter', 'server.syscall', 'isolate.syscalls']
            },
            {
              id: 'buf',
              label: 'Write buffer',
              sub: 'in-txn overlay',
              x: 230,
              y: 120,
              tone: 'yellow',
              code: ['db.writes', 'db.transaction']
            },
            {
              id: 'val',
              label: 'Validate',
              sub: 'schema + limits',
              x: 440,
              y: 20,
              tone: 'red',
              code: ['values.validators']
            },
            {
              id: 'ix',
              label: 'Index updates',
              sub: 'old key ✗ new key ✓',
              x: 440,
              y: 220,
              tone: 'red',
              code: ['persistence.documentLog', 'db.writes']
            },
            {
              id: 'log',
              label: 'Commit @ ts',
              sub: 'docs + index rows',
              x: 680,
              y: 120,
              tone: 'plain',
              code: ['db.committer', 'persistence.sqliteWrite', 'persistence.sqlite']
            },
            {
              id: 'subs',
              label: 'Readers',
              sub: 'snapshot ≥ ts',
              x: 880,
              y: 120,
              w: 100,
              code: ['db.snapshot', 'db.publish']
            }
          ],
          edges: [
            {
              id: 'h-b',
              from: 'h',
              to: 'buf',
              code: ['server.dbWriter', 'db.writes']
            },
            {
              id: 'b-v',
              from: 'buf',
              to: 'val'
            },
            {
              id: 'b-i',
              from: 'buf',
              to: 'ix',
              code: ['persistence.documentLog']
            },
            {
              id: 'v-l',
              from: 'val',
              to: 'log',
              code: ['db.committer']
            },
            {
              id: 'i-l',
              from: 'ix',
              to: 'log',
              code: ['persistence.sqliteWrite']
            },
            {
              id: 'l-s',
              from: 'log',
              to: 'subs',
              code: ['db.publish', 'db.subscriptions']
            }
          ],
          steps: [
            {
              title: 'Writes are buffered',
              text: "patch/insert/delete don't touch storage. They go into a per-transaction write buffer. Later reads in the same mutation see them (read-your-own-writes inside the txn).",
              nodes: ['h', 'buf'],
              edges: ['h-b']
            },
            {
              title: 'Schema validation',
              text: "The new document version is validated against the table's validator (when schemaValidation is on) and size limits. A failure throws and discards the whole transaction.",
              nodes: ['buf', 'val'],
              edges: ['b-v']
            },
            {
              title: 'Compute index deltas',
              text: "For every index on the table, the old key is removed and the new key added. A patch that doesn't change indexed fields doesn't move the doc in those indexes.",
              nodes: ['buf', 'ix'],
              edges: ['b-i']
            },
            {
              title: 'Atomic commit',
              text: 'Document revisions and index entries are written together at one commit timestamp. MVCC means older snapshots still see the previous revision.',
              nodes: ['val', 'ix', 'log'],
              edges: ['v-l', 'i-l']
            },
            {
              title: 'Visible to new snapshots',
              text: 'Any query evaluated at a timestamp ≥ commit ts sees the change. Subscriptions whose read ranges include the old or new index keys are invalidated.',
              nodes: ['log', 'subs'],
              edges: ['l-s']
            }
          ]
        }
      ]
    },
    {
      id: 'ops',
      title: 'Index backfills, staged indexes, and limits',
      blocks: [
        {
          type: 'p',
          text: "Adding an index to a large table means building it from existing data. On push, Convex backfills new indexes before the push completes, and the index can't be queried until it's ready. For very large tables you can declare an index as **staged** so it backfills in the background without blocking the deploy, then un-stage it to make it usable once it's built (check the docs for the current syntax)."
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Index hygiene',
          text: 'Every index costs write amplification: each insert or patch of an indexed field updates every index on the table. Prefer one compound index such as `["author","status"]` that serves both` eq(author)` and `eq(author).eq(status)` over two separate ones. A prefix of a compound index is itself usable.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: "A table of shifts has an index on ['team', 'role'], in that order. Which range expression can that index not serve?",
          options: [
            'range.eq("team", teamId)',
            'range.eq("team", teamId).eq("role", "nurse")',
            'range.eq("role", "nurse")',
            'range.eq("team", teamId).eq("role", "nurse").gte("_creationTime", since)'
          ],
          answer: 2,
          explain:
            "You must constrain index fields as a prefix, in order. Skipping 'team' to constrain 'role' doesn't describe a contiguous range. Define an index starting with 'role' if you need that access path.",
          conceptId: 'document-tables'
        },
        {
          type: 'check',
          q: 'Which query has the smallest read set?',
          options: [
            'query("posts").filter(q => q.eq(q.field("author"), id)).first()',
            'query("posts").withIndex("by_author_status", q => q.eq("author", id)).first()',
            'query("posts").collect() then .find() in JS',
            'All the same — filter is applied by the database'
          ],
          answer: 1,
          explain:
            'With withIndex the scan starts at the first entry for that author and stops after one doc. The filter version walks by_creation_time until it hits a match, possibly thousands of docs, all in its read set. Filtering in JS after collect() reads everything.',
          conceptId: 'document-tables'
        },
        {
          type: 'check',
          q: "A query reads by_status eq('open'). A mutation changes a task from 'open' to 'closed'. Is the query invalidated?",
          options: [
            'No — the task is no longer open',
            'Yes — the delete of the old index key ("open", …) falls inside the read range',
            'Only if the query used .collect()',
            'Only after a timeout'
          ],
          answer: 1,
          explain:
            "Index maintenance removes the old key and inserts the new one. The removal of ('open', creationTime, id) intersects the query's range, so the query re-runs and the task correctly disappears from the list.",
          conceptId: 'index-range'
        },
        {
          type: 'check',
          q: "Shifts already have an index on ['team', 'role']. Should you add a second index on ['team'] alone?",
          options: [
            'Yes, a compound index can only be used with all fields',
            'No: eq("team", teamId) uses a prefix of the compound index',
            'Only for descending order',
            'Only if team is optional'
          ],
          answer: 1,
          explain:
            "Any prefix of a compound index is a valid range. A team-only index would just be redundant write amplification (though it orders by _creationTime directly after team, which can matter for 'newest in a team regardless of role').",
          conceptId: 'cursor-pagination'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['document-tables', 'index-range', 'cursor-pagination'],
  glossary: []
};
