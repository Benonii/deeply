import type { ModulePack } from '../../../courseSchema';

export const platformFeaturesModule: ModulePack = {
  id: 'platform-features',
  n: 7,
  title: 'Platform features',
  kicker: 'Scheduler · storage · auth · search · HTTP · components',
  minutes: 35,
  summary:
    'How every out-of-the-box feature (scheduler, crons, files, auth, text and vector search, HTTP actions, components, deployments) is built on the same transactional, reactive core.',
  sections: [
    {
      id: 'pf-thesis',
      title: 'One core, many features',
      blocks: [
        {
          type: 'p',
          text: "Most backends are a pile of separate products: a database, a job queue, a cron service, an object store, a search cluster, a vector database, an auth gateway, a webhook receiver. Convex ships all of these, but they aren't bolted-on services. Nearly every feature is **built on three primitives**: the transactional document database, the function runtime (queries, mutations, actions), and the sync engine that keeps query results live."
        },
        {
          type: 'p',
          text: "So each feature inherits the same guarantees. A scheduled job is a row in a system table, so it's transactional. A file is a row in `_storage` that points at blob storage, so its metadata is reactive. A search index is an index, so search results update by themselves. Once you see that, you can work out how most features behave without reading their docs."
        },
        {
          type: 'list',
          items: [
            '**Bottom**: the transaction log and persistence (documents and indexes).',
            '**Middle**: the database API (indexes, search indexes, vector indexes, system tables like `_scheduled_functions` and `_storage`), the function runtime (V8 queries and mutations, actions including Node), and the sync engine (subscriptions over WebSocket).',
            '**Top**: features built from them: scheduler, crons, file storage, auth, full-text search, vector search, HTTP actions and components.',
            'Every feature on top reuses what is underneath: transactions, reactivity and typed functions.'
          ]
        },
        {
          type: 'callout',
          kind: 'analogy',
          title: 'A feature is a recipe, not a product',
          text: 'When you meet a new Convex feature, ask three things. Where is its state stored (which table, system or user)? Which function type runs it (query, mutation or action)? Is the result reactive? Those three answers tell you its consistency, its failure modes and its cost.'
        }
      ]
    },
    {
      id: 'pf-scheduler',
      title: 'Scheduler: durable jobs that commit with your mutation',
      blocks: [
        {
          type: 'p',
          text: "`context.scheduler.runAfter(delayMs, fnRef, args)` and `context.scheduler.runAt(timestamp, fnRef, args)` enqueue a function to run later. In a mutation, the scheduling call **writes a document into the system table** `_scheduled_functions` as part of the mutation's own transaction. That's where the scheduler gets its guarantees:"
        },
        {
          type: 'list',
          items: [
            '**Atomic with your writes.** If the mutation throws, or is retried after an OCC conflict, the job never existed. You can\'t get "order saved but email job lost" or "email sent for an order that rolled back".',
            "**Scheduled mutations run exactly once.** They're transactions, so the scheduler can commit the mutation and mark the job done atomically, and retry on transient failures without double effects.",
            "**Scheduled actions run at most once.** Actions have side effects Convex can't roll back (a `fetch` to Stripe), so they aren't retried automatically. If one fails partway through, you decide what to do (or use the action-retrier / workpool components).",
            '**Observable and reactive.** `_scheduled_functions` is queryable with `context.db.system.get(id)` / `context.db.system.query("_scheduled_functions")`. The job\'s state (pending, inProgress, success, failed, canceled) is just data, so a UI can subscribe to it.',
            "**Cancelable.** `runAfter` returns an `Id<\"_scheduled_functions\">`, and `context.scheduler.cancel(id)` cancels it. A job that hasn't started won't run. A running action isn't interrupted, but no further scheduled work starts."
          ]
        },
        {
          type: 'code',
          title: 'convex/orders.ts — schedule work transactionally',
          lang: 'ts',
          code: 'import { mutation, internalAction, internalMutation } from "./_generated/server";\nimport { internal } from "./_generated/api";\nimport { v } from "convex/values";\n\nexport const placeOrder = mutation({\n  args: { products: v.array(v.id("products")) },\n  handler: async (context, { products }) => {\n    const user = await context.auth.getUserIdentity();\n    if (!user) throw new Error("Unauthenticated");\n    const orderId = await context.db.insert("orders", {\n      owner: user.tokenIdentifier, products, status: "pending",\n    });\n    // Written into _scheduled_functions in THIS transaction.\n    // If anything below throws, the job never exists.\n    await context.scheduler.runAfter(0, internal.orders.chargeCard, { orderId });\n    // Auto-expire unpaid orders after 15 minutes\n    await context.scheduler.runAfter(15 * 60_000, internal.orders.expire, { orderId });\n    return orderId;\n  },\n});\n\nexport const chargeCard = internalAction({\n  args: { orderId: v.id("orders") },\n  handler: async (context, { orderId }) => {\n    const response = await fetch("https://api.stripe.com/v1/...", { method: "POST" }); // side effect\n    const ok = response.ok;\n    // Close the loop transactionally\n    await context.runMutation(internal.orders.markPaid, { orderId, ok });\n  },\n});\n\nexport const markPaid = internalMutation({\n  args: { orderId: v.id("orders"), ok: v.boolean() },\n  handler: async (context, { orderId, ok }) => {\n    await context.db.patch(orderId, { status: ok ? "paid" : "failed" });\n  },\n});\n\nexport const expire = internalMutation({\n  args: { orderId: v.id("orders") },\n  handler: async (context, { orderId }) => {\n    const order = await context.db.get(orderId);\n    if (order?.status === "pending") await context.db.patch(orderId, { status: "expired" });\n  },\n});',
          note: "`runAfter(0, ...)` is the standard way to kick off an action from a mutation. A mutation can't call an action directly, because actions have side effects and the mutation may be retried."
        },
        {
          type: 'flow',
          title: 'Mutation → scheduled action → mutation (the canonical pipeline)',
          height: 400,
          nodes: [
            {
              id: 'client',
              label: 'Client',
              sub: 'useMutation',
              x: 20,
              y: 40,
              tone: 'plain',
              code: ['client.enqueueMutation', 'client.protocol']
            },
            {
              id: 'mut',
              label: 'placeOrder',
              sub: 'mutation (txn)',
              x: 300,
              y: 40,
              tone: 'yellow',
              code: ['server.registration', 'application.mutation']
            },
            {
              id: 'sched',
              label: '_scheduled_functions',
              sub: 'system table',
              x: 600,
              y: 40,
              w: 200,
              tone: 'purple',
              code: ['server.scheduler', 'scheduler.mutation']
            },
            {
              id: 'exec',
              label: 'Scheduler',
              sub: 'executor loop',
              x: 620,
              y: 180,
              tone: 'plain',
              code: ['scheduler.action', 'scheduler.mutation']
            },
            {
              id: 'act',
              label: 'chargeCard',
              sub: 'action (side effects)',
              x: 300,
              y: 180,
              tone: 'red',
              code: ['server.actionCtx', 'node.executor']
            },
            {
              id: 'ext',
              label: 'Stripe API',
              sub: 'fetch',
              x: 20,
              y: 180,
              tone: 'plain'
            },
            {
              id: 'mut2',
              label: 'markPaid',
              sub: 'internalMutation',
              x: 300,
              y: 310,
              tone: 'yellow',
              code: ['server.registration', 'scheduler.mutation']
            },
            {
              id: 'db',
              label: 'orders table',
              sub: 'reactive',
              x: 620,
              y: 310,
              tone: 'purple',
              code: ['db.subscriptions', 'persistence.sqlite']
            }
          ],
          edges: [
            {
              id: 'c-m',
              from: 'client',
              to: 'mut',
              label: 'mutation',
              code: ['client.enqueueMutation', 'sync.mutation']
            },
            {
              id: 'm-s',
              from: 'mut',
              to: 'sched',
              label: 'insert job',
              code: ['server.scheduler', 'db.writes']
            },
            {
              id: 's-e',
              from: 'sched',
              to: 'exec',
              label: 'due?',
              code: ['scheduler.action', 'scheduler.mutation']
            },
            {
              id: 'e-a',
              from: 'exec',
              to: 'act',
              label: 'run',
              code: ['scheduler.action', 'server.actionCtx']
            },
            {
              id: 'a-x',
              from: 'act',
              to: 'ext',
              label: 'HTTP'
            },
            {
              id: 'a-m2',
              from: 'act',
              to: 'mut2',
              label: 'runMutation',
              code: ['server.runUdf', 'server.actionCtx']
            },
            {
              id: 'm2-db',
              from: 'mut2',
              to: 'db',
              label: 'patch',
              code: ['server.dbWriter', 'db.writes']
            },
            {
              id: 'db-c',
              from: 'db',
              to: 'client',
              label: 'subscription push',
              code: ['db.subscriptions', 'sync.transition', 'client.remoteQuerySet']
            }
          ],
          steps: [
            {
              title: 'Client calls a mutation',
              text: 'The client sends placeOrder over the WebSocket. The mutation runs in a V8 isolate inside a serializable transaction.',
              nodes: ['client', 'mut'],
              edges: ['c-m']
            },
            {
              title: 'Scheduling is a write',
              text: 'context.scheduler.runAfter inserts a job document into _scheduled_functions in the same transaction as the order insert. They commit together or not at all.',
              nodes: ['mut', 'sched'],
              edges: ['m-s']
            },
            {
              title: 'The scheduler picks it up',
              text: "After commit, the scheduler sees jobs whose scheduled time has passed and starts them, honouring the deployment's concurrency limits.",
              nodes: ['sched', 'exec'],
              edges: ['s-e']
            },
            {
              title: 'The action runs',
              text: "The action can fetch, call Node SDKs and run for minutes. It isn't a transaction and is executed at most once, so it isn't retried automatically.",
              nodes: ['exec', 'act'],
              edges: ['e-a']
            },
            {
              title: 'Side effect',
              text: 'The action calls the outside world (Stripe). If the action crashes now, Convex will not retry it. Make external calls idempotent (idempotency keys) or use a retrier/workpool.',
              nodes: ['act', 'ext'],
              edges: ['a-x']
            },
            {
              title: 'Write the result back with a mutation',
              text: 'Actions have no context.db. They record results through context.runMutation(internal...), which is its own exactly-once transaction.',
              nodes: ['act', 'mut2'],
              edges: ['a-m2']
            },
            {
              title: 'Reactivity closes the loop',
              text: "The patch to orders invalidates every subscription whose read set covers that document. The client's useQuery re-renders with status 'paid', with no polling.",
              nodes: ['mut2', 'db', 'client'],
              edges: ['m2-db', 'db-c']
            }
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Scheduling from an action is NOT atomic',
          text: "In an action, `context.scheduler.runAfter` commits the job immediately, because there's no surrounding transaction. If the action then throws, the job still runs. Schedule from mutations whenever the job should depend on other writes."
        },
        {
          type: 'callout',
          kind: 'deep',
          title: "Why mutations can't call actions directly",
          text: 'Mutations are deterministic and retried on OCC conflict. If a mutation could `fetch`, every retry would repeat the side effect. The scheduler fixes this by turning "call that action" into data (a row), which commits once. The effectful work then happens outside the transaction, after commit.'
        }
      ]
    },
    {
      id: 'pf-crons',
      title: 'Cron jobs: declarative schedules',
      blocks: [
        {
          type: 'p',
          text: "Recurring jobs are declared in `convex/crons.ts` with `cronJobs()`. On `npx convex deploy` / `dev`, the backend reconciles the declared crons with what's registered. Each run is then executed through the same scheduling machinery, so cron-run mutations get exactly-once and cron-run actions get at-most-once."
        },
        {
          type: 'code',
          title: 'convex/crons.ts',
          lang: 'ts',
          code: 'import { cronJobs } from "convex/server";\nimport { internal } from "./_generated/api";\n\nconst crons = cronJobs();\n\ncrons.interval("purge stale sessions", { minutes: 30 }, internal.sessions.purge, {});\ncrons.daily("daily digest", { hourUTC: 14, minuteUTC: 0 }, internal.email.digest, {});\ncrons.cron("weekly report", "0 9 * * 1", internal.reports.weekly, {}); // standard cron syntax (UTC)\n\nexport default crons;'
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Crons should do bounded work',
          text: "A cron mutation is still one transaction with read/write limits. For big jobs (purge a million rows), have the cron process one page and schedule itself (or use the workpool / migrations components) until it's done. If a cron run is still going when the next one is due, Convex skips the overlapping run rather than stacking them (check docs for the exact semantics)."
        }
      ]
    },
    {
      id: 'pf-files',
      title: 'File storage: blobs outside, metadata inside',
      blocks: [
        {
          type: 'p',
          text: 'File bytes live in blob storage (object storage such as S3 behind Convex cloud; local disk or S3-compatible storage for self-hosted). Each file also has a metadata document in the system table `_storage`: `_id`(a `Id<"_storage">`), `sha256`, `size`, `contentType`, `_creationTime`. You store the storage ID in your own documents and resolve it to a URL with `context.storage.getUrl(id)`.'
        },
        {
          type: 'p',
          text: 'There are three ways files get in:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**Upload URLs** (best for browser uploads of any size): a mutation calls `context.storage.generateUploadUrl()`, the client POSTs the bytes straight to that short-lived URL, gets back `{ storageId }`, then calls a second mutation to save it.',
            '**HTTP action upload**: the client POSTs to your `httpAction`, which calls `context.storage.store(blob)`. One round trip and custom logic, but the request size is limited (about 20 MB; check docs).',
            '**From an action**: `context.storage.store(blob)` after generating or fetching content (an AI image, a downloaded PDF).'
          ]
        },
        {
          type: 'flow',
          title: 'Upload-URL flow (3 steps, bytes never touch your functions)',
          height: 360,
          nodes: [
            {
              id: 'b',
              label: 'Browser',
              sub: 'File input',
              x: 20,
              y: 140,
              tone: 'plain'
            },
            {
              id: 'gen',
              label: 'generateUploadUrl',
              sub: 'mutation',
              x: 330,
              y: 20,
              w: 200,
              tone: 'yellow',
              code: ['storage.files', 'server.storage']
            },
            {
              id: 'blob',
              label: 'Blob storage',
              sub: 'upload endpoint',
              x: 330,
              y: 150,
              w: 200,
              tone: 'red',
              code: ['storage.files']
            },
            {
              id: 'meta',
              label: '_storage',
              sub: 'system table',
              x: 700,
              y: 150,
              tone: 'purple',
              code: ['storage.files', 'server.storage']
            },
            {
              id: 'save',
              label: 'saveMessage',
              sub: 'mutation',
              x: 330,
              y: 280,
              w: 200,
              tone: 'yellow',
              code: ['server.dbWriter', 'server.registration']
            },
            {
              id: 'tbl',
              label: 'messages',
              sub: '{ storageId }',
              x: 700,
              y: 280,
              tone: 'purple',
              code: ['server.dbWriter', 'value.id']
            }
          ],
          edges: [
            {
              id: 'b-g',
              from: 'b',
              to: 'gen',
              label: '1. ask URL',
              code: ['server.storage', 'client.enqueueMutation']
            },
            {
              id: 'b-bl',
              from: 'b',
              to: 'blob',
              label: '2. POST bytes',
              code: ['storage.files', 'http.actions']
            },
            {
              id: 'bl-m',
              from: 'blob',
              to: 'meta',
              label: 'record',
              code: ['storage.files']
            },
            {
              id: 'b-s',
              from: 'b',
              to: 'save',
              label: '3. save id',
              code: ['client.enqueueMutation', 'values.validators']
            },
            {
              id: 's-t',
              from: 'save',
              to: 'tbl',
              label: 'insert',
              code: ['server.dbWriter', 'db.writes']
            }
          ],
          steps: [
            {
              title: 'Ask for an upload URL',
              text: 'A mutation calls context.storage.generateUploadUrl() and returns a short-lived signed URL (it expires after about an hour). Put your auth check here: this is where you decide who may upload.',
              nodes: ['b', 'gen'],
              edges: ['b-g']
            },
            {
              title: 'POST the bytes directly',
              text: "fetch(url, { method: 'POST', headers: { 'Content-Type': file.type }, body: file }). The bytes stream to blob storage, not through a V8 isolate, so function limits don't apply.",
              nodes: ['b', 'blob'],
              edges: ['b-bl']
            },
            {
              title: 'Metadata row appears',
              text: 'Convex writes a document to _storage with sha256, size and contentType. The response JSON contains { storageId }.',
              nodes: ['blob', 'meta'],
              edges: ['bl-m']
            },
            {
              title: 'Persist the reference',
              text: 'The client calls a second mutation that stores storageId (v.id("_storage")) in your table, with your validation and auth checks.',
              nodes: ['b', 'save', 'tbl'],
              edges: ['b-s', 's-t']
            },
            {
              title: 'Serve it reactively',
              text: 'A query reads the message and calls context.storage.getUrl(storageId) to get a serving URL. Delete with context.storage.delete(id). Clean up orphans (uploaded but never saved) with a cron.',
              nodes: ['tbl', 'meta'],
              edges: []
            }
          ]
        },
        {
          type: 'code',
          title: 'convex/files.ts',
          lang: 'ts',
          code: 'export const generateUploadUrl = mutation({\n  args: {},\n  handler: async (context) => {\n    if (!(await context.auth.getUserIdentity())) throw new Error("Unauthenticated");\n    return await context.storage.generateUploadUrl();\n  },\n});\n\nexport const sendImage = mutation({\n  args: { storageId: v.id("_storage"), body: v.string() },\n  handler: async (context, { storageId, body }) => {\n    await context.db.insert("messages", { storageId, body, format: "image" });\n  },\n});\n\nexport const list = query({\n  args: {},\n  handler: async (context) => {\n    const messages = await context.db.query("messages").order("desc").take(50);\n    return Promise.all(messages.map(async (message) => ({\n      ...message,\n      url: message.storageId ? await context.storage.getUrl(message.storageId) : null,\n    })));\n  },\n});'
        },
        {
          type: 'code',
          title: 'client — the upload',
          lang: 'tsx',
          code: 'const generateUploadUrl = useMutation(api.files.generateUploadUrl);\nconst sendImage = useMutation(api.files.sendImage);\n\nasync function onUpload(file: File) {\n  const postUrl = await generateUploadUrl();\n  const response = await fetch(postUrl, {\n    method: "POST",\n    headers: { "Content-Type": file.type },\n    body: file,\n  });\n  const { storageId } = await response.json();\n  await sendImage({ storageId, body: file.name });\n}'
        }
      ]
    },
    {
      id: 'pf-auth',
      title: 'Auth: identity is a verified JWT on the connection',
      blocks: [
        {
          type: 'p',
          text: "Convex doesn't make you run an auth server. It verifies [[oidc|OpenID Connect]] JWTs from providers you configure in `convex/auth.config.ts`: Clerk, Auth0, WorkOS, any OIDC issuer, custom JWT, or the first-party **Convex Auth** library (which runs the auth flows inside your own deployment and issues tokens itself)."
        },
        {
          type: 'code',
          title: 'convex/auth.config.ts',
          lang: 'ts',
          code: 'export default {\n  providers: [\n    {\n      domain: process.env.CLERK_JWT_ISSUER_DOMAIN, // the token\'s "iss"\n      applicationID: "convex",                     // the token\'s "aud"\n    },\n  ],\n};'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            'The client gets a JWT from the provider and passes a token fetcher to `ConvexProviderWithClerk` / `ConvexProviderWithAuth` (or `client.setAuth(fetchToken)`).',
            'The client sends an `Authenticate` message over the WebSocket. The backend checks the signature against the public keys the issuer publishes as a JWKS (JSON Web Key Set), plus `iss`, `aud` and expiry.',
            'Every function on that connection sees `context.auth.getUserIdentity()`, which returns a `UserIdentity` (`tokenIdentifier`, `subject`, `issuer`, plus claims like `email`, `name`) or `null`.',
            'Before the token expires, the client fetches a fresh one and re-authenticates **on the same socket**. The identity version changes, so queries re-run under the new identity.'
          ]
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Identity is part of the cache key',
          text: 'Query results are cached per (function, args, identity). Two users calling `api.messages.mine` with identical args never share a cached result, because `getUserIdentity()` is an input to the query just like its args. This is why auth is "reactive": when your token changes, or you log out, the client\'s query set is re-evaluated under the new identity.'
        },
        {
          type: 'code',
          title: 'Map identity → your users table',
          lang: 'ts',
          code: 'export const me = query({\n  args: {},\n  handler: async (context) => {\n    const identity = await context.auth.getUserIdentity();\n    if (!identity) return null;\n    return await context.db\n      .query("users")\n      .withIndex("by_token", (range) => range.eq("tokenIdentifier", identity.tokenIdentifier))\n      .unique();\n  },\n});',
          note: 'Key users on `tokenIdentifier` (issuer + subject), which is unique across providers. Keep the users table up to date with a "store user" mutation on login, or with provider webhooks through an HTTP action.'
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Authorization is your job, in every public function',
          text: "Convex authenticates (who is this?). Your functions authorize (may they do this?). There's no row-level-security layer by default: every exported `query`/`mutation`/`action` is a public API endpoint. Check identity and ownership in each one, or wrap them with `customQuery`/`customMutation` from convex-helpers."
        }
      ]
    },
    {
      id: 'pf-search',
      title: 'Full-text search: reactive, transactional search indexes',
      blocks: [
        {
          type: 'p',
          text: 'A `searchIndex` is declared in the schema next to normal indexes. It names one `searchField` (a string that gets tokenized) and optional `filterFields` for fast equality filters. Search indexes are kept up to date transactionally like any other index: a document you just wrote shows up in search in the same snapshot. Search queries are also **reactive**, so a `useQuery` on search results updates when matching documents change.'
        },
        {
          type: 'code',
          title: 'schema + query',
          lang: 'ts',
          code: '// schema.ts\nmessages: defineTable({ body: v.string(), channel: v.id("channels"), author: v.string() })\n  .searchIndex("search_body", { searchField: "body", filterFields: ["channel"] }),\n\n// messages.ts\nexport const search = query({\n  args: { text: v.string(), channel: v.id("channels") },\n  handler: (context, { text, channel }) =>\n    context.db\n      .query("messages")\n      .withSearchIndex("search_body", (search) => search.search("body", text).eq("channel", channel))\n      .take(20), // results come back in relevance order\n});'
        },
        {
          type: 'list',
          items: [
            "Relevance uses BM25-style scoring over terms. The last term gets prefix matching (good for type-ahead), and there's limited fuzzy matching (check docs, this has changed over time).",
            "Results are ordered by relevance only. You can't `.order()` a search query.",
            'Filter fields are equality-only and part of the index. Anything else you `.filter()` after the fact, which costs scanned results.',
            "There's a cap on how many results one search query can return (about 1024; check docs). Paginate with `.paginate()`.",
            'Under the hood the backend uses a Tantivy-based inverted index: segments built in the background from the transaction log, plus an in-memory index over recent writes so new documents are searchable immediately.'
          ]
        }
      ]
    },
    {
      id: 'pf-vector',
      title: 'Vector search: ANN in actions, documents in queries',
      blocks: [
        {
          type: 'p',
          text: 'A `vectorIndex` declares a `vectorField` (an `v.array(v.float64())` of fixed `dimensions`) and optional `filterFields`. Vector search is **only available in actions**, through `context.vectorSearch(table, index, { vector, limit, filter })`. It returns `{ _id, _score }` pairs (cosine similarity), and you then load the documents with a query.'
        },
        {
          type: 'code',
          title: 'RAG retrieval in two hops',
          lang: 'ts',
          code: '// schema.ts\nchunks: defineTable({ text: v.string(), docId: v.id("docs"), embedding: v.array(v.float64()) })\n  .vectorIndex("by_embedding", { vectorField: "embedding", dimensions: 1536, filterFields: ["docId"] }),\n\n// rag.ts\nexport const retrieve = action({\n  args: { question: v.string() },\n  handler: async (context, { question }) => {\n    const vector = await embed(question);                 // fetch to an embeddings API\n    const hits = await context.vectorSearch("chunks", "by_embedding", { vector, limit: 8 });\n    const chunks: Doc<"chunks">[] = await context.runQuery(internal.rag.fetchChunks, {\n      ids: hits.map((hit) => hit._id),\n    });\n    return chunks;\n  },\n});\n\nexport const fetchChunks = internalQuery({\n  args: { ids: v.array(v.id("chunks")) },\n  handler: async (context, { ids }) =>\n    (await Promise.all(ids.map((id) => context.db.get(id)))).filter((chunk) => chunk !== null),\n});'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Why only in actions?',
          text: "Approximate nearest-neighbour search isn't part of the deterministic, read-set-tracked query model. Its results can't be cheaply turned into an index range that the subscription manager can invalidate. Convex keeps queries precisely reactive by doing ANN in actions (non-reactive), then switching back to documents. For reactive results, store the hit IDs in a table and subscribe to that."
        },
        {
          type: 'compare',
          caption: 'Search flavours compared',
          head: ['', 'Database index', 'Search index', 'Vector index'],
          rows: [
            ['Declared with', '`.index()`', '`.searchIndex()`', '`.vectorIndex()`'],
            ['Used from', 'query / mutation', 'query / mutation', 'action only'],
            ['Reactive', 'yes', 'yes', 'no (fetch docs in a query)'],
            ['Ordering', 'index key order', 'relevance', 'similarity score'],
            ['Filters', 'range on key prefix', 'equality on filterFields', 'eq / or on filterFields'],
            [
              'Typical use',
              'lookups, ranges, pagination',
              'type-ahead, keyword search',
              'semantic search, retrieval-augmented generation'
            ]
          ]
        }
      ]
    },
    {
      id: 'pf-http',
      title: 'HTTP actions: your public REST & webhook surface',
      blocks: [
        {
          type: 'p',
          text: "HTTP actions use the standard `Request`/`Response` Fetch API and are routed in `convex/http.ts`. They're served from your deployment's `.convex.site` domain (not `.convex.cloud`). They behave like actions: no direct `context.db`, and they use `context.runQuery` / `context.runMutation` / `context.runAction`. They run in the Convex (V8) runtime."
        },
        {
          type: 'code',
          title: 'convex/http.ts — a verified webhook',
          lang: 'ts',
          code: 'import { httpRouter } from "convex/server";\nimport { httpAction } from "./_generated/server";\nimport { internal } from "./_generated/api";\n\nconst http = httpRouter();\n\nhttp.route({\n  path: "/stripe/webhook",\n  method: "POST",\n  handler: httpAction(async (context, request) => {\n    const signature = request.headers.get("stripe-signature");\n    const payload = await request.text();\n    // Verify (or forward to a "use node" internalAction that uses the Stripe SDK)\n    const ok = await context.runAction(internal.stripe.verifyAndFulfill, { signature, payload });\n    return new Response(null, { status: ok ? 200 : 400 });\n  }),\n});\n\n// CORS preflight for browser callers\nhttp.route({\n  path: "/api/echo",\n  method: "OPTIONS",\n  handler: httpAction(async () => new Response(null, {\n    headers: {\n      "Access-Control-Allow-Origin": process.env.CLIENT_ORIGIN!,\n      "Access-Control-Allow-Methods": "POST",\n      "Access-Control-Allow-Headers": "Content-Type, Authorization",\n    },\n  })),\n});\n\nexport default http;'
        },
        {
          type: 'flow',
          title: 'Webhook → HTTP action → mutation → live UI',
          height: 300,
          nodes: [
            {
              id: 'ext',
              label: 'Stripe / GitHub',
              sub: 'webhook sender',
              x: 20,
              y: 40,
              tone: 'plain'
            },
            {
              id: 'site',
              label: '*.convex.site',
              sub: 'httpRouter',
              x: 280,
              y: 40,
              tone: 'plain',
              code: ['http.actions', 'local_backend.router']
            },
            {
              id: 'ha',
              label: 'httpAction',
              sub: 'verify signature',
              x: 540,
              y: 40,
              tone: 'red',
              code: ['http.actions']
            },
            {
              id: 'mut',
              label: 'internalMutation',
              sub: 'idempotent upsert',
              x: 800,
              y: 40,
              w: 180,
              tone: 'yellow',
              code: ['server.registration', 'application.mutation']
            },
            {
              id: 'tbl',
              label: 'payments table',
              sub: 'transaction log',
              x: 800,
              y: 200,
              w: 180,
              tone: 'purple',
              code: ['db.committer', 'persistence.sqliteWrite']
            },
            {
              id: 'ui',
              label: 'Dashboard',
              sub: 'useQuery',
              x: 280,
              y: 200,
              tone: 'plain',
              code: ['client.useQuery', 'client.useSubscription']
            }
          ],
          edges: [
            {
              id: 'e-s',
              from: 'ext',
              to: 'site',
              label: 'POST',
              code: ['local_backend.router', 'http.actions']
            },
            {
              id: 's-h',
              from: 'site',
              to: 'ha',
              label: 'route',
              code: ['http.actions', 'local_backend.router']
            },
            {
              id: 'h-m',
              from: 'ha',
              to: 'mut',
              label: 'runMutation',
              code: ['server.runUdf', 'application.mutation']
            },
            {
              id: 'm-t',
              from: 'mut',
              to: 'tbl',
              label: 'commit',
              code: ['db.committer', 'db.publish']
            },
            {
              id: 't-u',
              from: 'tbl',
              to: 'ui',
              label: 'push',
              code: ['db.subscriptions', 'sync.transition']
            },
            {
              id: 'h-e',
              from: 'ha',
              to: 'ext',
              label: '200 OK',
              code: ['http.actions']
            }
          ],
          steps: [
            {
              title: 'Provider POSTs an event',
              text: 'The external service sends a signed POST to https://<deployment>.convex.site/stripe/webhook.',
              nodes: ['ext', 'site'],
              edges: ['e-s']
            },
            {
              title: 'Router matches path + method',
              text: 'httpRouter dispatches on exact path or pathPrefix plus the HTTP method, then invokes the httpAction with a standard Request.',
              nodes: ['site', 'ha'],
              edges: ['s-h']
            },
            {
              title: 'Verify before trusting',
              text: "HTTP actions are fully public. Verify the signature (a keyed hash, or the provider's SDK) before doing anything. Read the raw body with request.text(), since signature checks need the exact bytes.",
              nodes: ['ha'],
              edges: []
            },
            {
              title: 'Write through a mutation',
              text: 'context.runMutation(internal.payments.record, ...) commits atomically. Make it idempotent (look up by event id first), because providers retry deliveries.',
              nodes: ['ha', 'mut', 'tbl'],
              edges: ['h-m', 'm-t']
            },
            {
              title: 'Every subscriber updates',
              text: 'The commit invalidates matching subscriptions, so dashboards showing payments re-render within milliseconds.',
              nodes: ['tbl', 'ui'],
              edges: ['t-u']
            },
            {
              title: 'Acknowledge',
              text: "Return a 2xx quickly. Push slow follow-up work to context.scheduler.runAfter(0, ...) inside the mutation so the webhook doesn't time out.",
              nodes: ['ha', 'ext'],
              edges: ['h-e']
            }
          ]
        }
      ]
    },
    {
      id: 'pf-components',
      title: 'Components: sandboxed backend packages',
      blocks: [
        {
          type: 'p',
          text: "Components are reusable backend modules (npm packages) with their **own tables, functions, schema and scheduled jobs**, isolated from your app. You install one in `convex/convex.config.ts`; its tables don't show up in your `context.db`, and it can only touch your data through the arguments you pass. Its functions are called transactionally: a component mutation called from your mutation commits or rolls back with it."
        },
        {
          type: 'code',
          title: 'convex/convex.config.ts',
          lang: 'ts',
          code: 'import { defineApp } from "convex/server";\nimport aggregate from "@convex-dev/aggregate/convex.config";\nimport rateLimiter from "@convex-dev/rate-limiter/convex.config";\nimport workpool from "@convex-dev/workpool/convex.config";\n\nconst app = defineApp();\napp.use(aggregate, { name: "leaderboard" });   // a named instance\napp.use(rateLimiter);\napp.use(workpool, { name: "emailPool" });\nexport default app;'
        },
        {
          type: 'code',
          title: 'Using a component from your code',
          lang: 'ts',
          code: 'import { components } from "./_generated/api";\nimport { RateLimiter, MINUTE } from "@convex-dev/rate-limiter";\n\nconst rate = new RateLimiter(components.rateLimiter, {\n  sendMessage: { kind: "token bucket", rate: 10, period: MINUTE, capacity: 3 },\n});\n\nexport const send = mutation({\n  args: { body: v.string() },\n  handler: async (context, { body }) => {\n    const user = await requireUser(context);\n    await rate.limit(context, "sendMessage", { key: user._id, throws: true }); // transactional\n    await context.db.insert("messages", { body, author: user._id });\n  },\n});'
        },
        {
          type: 'compare',
          caption: 'Commonly used components',
          head: ['Component', 'Solves', 'How (built on core)'],
          rows: [
            [
              'aggregate',
              'O(log n) counts, sums, rank, offset pagination',
              'Its own B-tree stored in component tables, updated in your mutation'
            ],
            [
              'sharded-counter',
              'High-write counters without OCC contention',
              'Spreads increments over N shard docs, sums on read'
            ],
            [
              'rate-limiter',
              'Token bucket / fixed window limits',
              'State rows updated transactionally with the guarded write'
            ],
            ['workpool', 'Bounded parallelism, retries, completion callbacks', 'Its own job tables + scheduler'],
            ['action-retrier', 'Retry flaky actions with backoff', 'Scheduler + status rows'],
            ['migrations', 'Batched, resumable data migrations', 'Paginated mutations that schedule themselves'],
            ['crons (dynamic)', 'Register crons at runtime', 'Stored schedules + scheduler'],
            [
              'presence, prosemirror-sync, agent, r2, …',
              'Presence, collab editing, AI agents, R2 storage',
              'Same building blocks'
            ]
          ]
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Why components can be transactional',
          text: "A component is a separate namespace inside the same deployment and the same transaction log. Calling a component mutation from your mutation is a sub-call inside one transaction (like `context.runMutation` inside a mutation). A rate-limit check, an aggregate update and your insert commit atomically. Microservices can't give you that."
        }
      ]
    },
    {
      id: 'pf-ops',
      title: 'Env vars, logs, import/export, backups',
      blocks: [
        {
          type: 'list',
          items: [
            '**Environment variables** are set per deployment (dashboard or `npx convex env set KEY value`) and read with `process.env.KEY` in any function. Changing one restarts nothing and needs no redeploy, though cached query results depend on them (check docs on invalidation).',
            '**Logs**: `console.log` from functions streams to the dashboard and to `npx convex dev` / `npx convex logs`. Log streams (Axiom, Datadog, webhook) are available on paid plans. Every function execution is also recorded with timing, read/write volume and errors.',
            '**Import/export**: `npx convex import` (JSON, JSON Lines, CSV, or a zip snapshot) and `npx convex export` (a zip archive of tables + files). Snapshot import can replace or append tables atomically.',
            '**Streaming export** (Fivetran / Airbyte connectors) replicates tables to a warehouse by tailing the transaction log through document-delta APIs. Streaming import is also available.',
            "**Backups**: on-demand or scheduled backups in the dashboard, restorable into the same or another deployment. A backup is a snapshot at a single timestamp, so it's consistent."
          ]
        },
        {
          type: 'code',
          title: 'CLI cheat sheet',
          lang: 'bash',
          code: 'npx convex dev                 # watch, typecheck, push to your personal dev deployment\nnpx convex deploy              # push to prod (uses CONVEX_DEPLOY_KEY in CI)\nnpx convex run messages:list \'{"channel":"..."}\'   # call any function, incl. internal\nnpx convex env set OPENAI_API_KEY sk-...           # per-deployment env var\nnpx convex logs                # tail logs\nnpx convex export --path backup.zip\nnpx convex import --table users users.jsonl\nnpx convex dashboard           # open the dashboard for this deployment'
        }
      ]
    },
    {
      id: 'pf-deployments',
      title: 'Deployments: dev, prod, preview, self-hosted',
      blocks: [
        {
          type: 'compare',
          head: ['Deployment', 'Created by', 'Used for', 'Notes'],
          rows: [
            [
              'Dev (per developer)',
              '`npx convex dev`',
              'Your local loop',
              'Each teammate gets their own backend; pushes on file save'
            ],
            [
              'Production',
              '`npx convex deploy`',
              'Real users',
              'One per project; deployed from your build pipeline with a production deploy key'
            ],
            [
              'Preview',
              'deploy with a preview deploy key + branch name',
              'Pull request previews (Vercel/Netlify)',
              'Fresh deployment per branch, optional --preview-run to seed data, auto-cleaned'
            ],
            [
              'Self-hosted',
              'Docker image (open-source backend)',
              'On-prem / compliance / local',
              'SQLite or Postgres (also MySQL) persistence, S3-compatible or local storage; you run the dashboard too'
            ]
          ]
        },
        {
          type: 'p',
          text: "**Deploy keys** are secrets scoped to a deployment type (prod or preview). In your build pipeline the frontend build usually runs as `npx convex deploy --cmd 'npm run build'`. That pushes functions, then runs your build with `CONVEX_URL` (or the framework-prefixed variant) injected, so the frontend points at the right backend."
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'What a push actually does',
          text: 'The CLI bundles `convex/` with esbuild, runs codegen and typechecks, then uploads modules. The backend analyzes them (exported functions, validators, crons, HTTP routes), validates the new schema against existing data, and backfills new indexes. Only then does it atomically switch to the new code version. If data violates the new schema, or an index is still backfilling, the push waits or fails instead of breaking production.'
        }
      ]
    },
    {
      id: 'pf-review',
      title: 'Feature map — terms & checks',
      blocks: [
        {
          type: 'keyterms',
          terms: [
            {
              term: '_scheduled_functions',
              def: 'System table of scheduled jobs. Written transactionally by context.scheduler; queryable through context.db.system.'
            },
            {
              term: 'runAfter / runAt',
              def: 'Schedule a function by delay or absolute timestamp. Returns a job id you can cancel.'
            },
            {
              term: 'Exactly-once vs at-most-once',
              def: 'Scheduled mutations are retried safely (transactional). Scheduled actions are not retried automatically.'
            },
            {
              term: '_storage',
              def: 'System table of file metadata (sha256, size, contentType). Bytes live in blob storage.'
            },
            {
              term: 'generateUploadUrl',
              def: 'Mutation-issued short-lived URL that the client POSTs file bytes to directly.'
            },
            {
              term: 'tokenIdentifier',
              def: 'Stable unique user key derived from issuer + subject of the JWT.'
            },
            {
              term: 'auth.config.ts',
              def: 'Declares the OIDC providers (domain = iss, applicationID = aud) whose JWTs Convex accepts.'
            },
            {
              term: 'searchIndex',
              def: 'Inverted text index on one searchField with equality filterFields. Reactive and transactional.'
            },
            {
              term: 'vectorIndex',
              def: 'ANN index over fixed-dimension float arrays. Queried only from actions with context.vectorSearch.'
            },
            {
              term: 'httpAction',
              def: 'Fetch-API handler routed by httpRouter on *.convex.site. Public, action-like.'
            },
            {
              term: 'Component',
              def: 'Sandboxed backend package with its own tables/functions, installed via convex.config.ts app.use().'
            },
            {
              term: 'Deploy key',
              def: 'Build pipeline secret that authorizes npx convex deploy to a prod or preview deployment.'
            }
          ]
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'A mutation creates an invoice, schedules a payment reminder for tomorrow, and then throws. What happens to the reminder?',
          options: [
            'It runs anyway, because scheduling is fire-and-forget',
            "It never exists: the job row is rolled back with the mutation's other writes",
            'It runs once the mutation is retried',
            'It is queued but marked failed'
          ],
          answer: 1,
          explain:
            'In a mutation, scheduling writes a row into _scheduled_functions inside the same transaction. A thrown error aborts the transaction, so nothing commits, including the job.',
          conceptId: 'durable-scheduling'
        },
        {
          type: 'check',
          q: "Why can't you call context.vectorSearch inside a query?",
          options: [
            "Vector indexes live in a different database that queries can't reach",
            "ANN results aren't part of the deterministic, read-set-tracked model that makes queries reactive and cacheable",
            'Queries are too slow for vectors',
            "It's a pricing restriction"
          ],
          answer: 1,
          explain:
            "Queries must be deterministic, and their read sets must be expressible as index ranges so the subscription manager can invalidate them. Approximate nearest neighbour doesn't fit, so it lives in actions. You then fetch documents with a (reactive) query.",
          conceptId: 'durable-scheduling'
        },
        {
          type: 'check',
          q: 'Which upload strategy streams bytes without passing through a Convex function?',
          options: [
            'context.storage.store in a mutation',
            'An HTTP action calling context.storage.store',
            'POSTing to a URL from context.storage.generateUploadUrl()',
            'Passing the file as a v.bytes() mutation arg'
          ],
          answer: 2,
          explain:
            "Upload URLs go straight to blob storage. Function arg/body limits don't apply, and you then save the returned storageId with a mutation. (Mutations can't call context.storage.store; it's available in actions.)",
          conceptId: 'verified-identity'
        },
        {
          type: 'check',
          q: "Two signed-in people open a page that subscribes to a 'my drafts' query called with no arguments. Can the server reuse one computed result for both?",
          options: [
            'Yes, the cache key is (function, args)',
            'No, identity is part of the cache key',
            'Only if they are on the same WebSocket',
            'Only for public queries'
          ],
          answer: 1,
          explain:
            'context.auth.getUserIdentity() is an input to the query, so the cache key includes identity. Results are never shared across users, and re-authenticating triggers a re-evaluation.',
          conceptId: 'verified-identity'
        },
        {
          type: 'check',
          q: 'Your rate-limiter component check and your message insert run in the same mutation. The insert throws. What happens to the consumed rate-limit token?',
          options: [
            'It stays consumed: components are separate services',
            'It is rolled back: component mutations run inside your transaction',
            'It is refunded asynchronously by a cron',
            'Undefined behaviour'
          ],
          answer: 1,
          explain:
            "Components share the deployment's transaction log. A component mutation called from your mutation is part of the same transaction and commits or aborts with it.",
          conceptId: 'sandboxed-components'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['durable-scheduling', 'verified-identity', 'sandboxed-components'],
  glossary: [
    {
      id: 'oidc',
      term: 'OIDC (OpenID Connect)',
      definition: 'A standard way for a sign-in provider to issue tokens that say who the user is.'
    }
  ]
};
