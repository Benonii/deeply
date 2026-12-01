import type { ModulePack } from '../../../courseSchema';

export const localFirstModule: ModulePack = {
  id: 'local-first',
  n: 7,
  title: 'Local-first architecture',
  kicker: 'Storage, sync servers, presence, permissions, migrations',
  minutes: 35,
  summary:
    'A CRDT is the merge function. A local-first app also needs durable local storage, a sync protocol, a server (or not), presence, access control and a way to change the schema without breaking old replicas.',
  sections: [
    {
      id: 'ideals',
      title: 'What "local-first" promises',
      blocks: [
        {
          type: 'p',
          text: 'Ink & Switch\'s 2019 essay "Local-first software: you own your data, in spite of the cloud" (Kleppmann, Wiggins, van Hardenberg, McGranaghan) lists seven ideals:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '**No spinners**: reads and writes hit local storage and are instant.',
            '**Your work is not trapped on one device**: it syncs across your devices.',
            '**The network is optional**: everything works offline.',
            '**Seamless collaboration** with others, in real time when online.',
            '**The long now**: data outlives the vendor and keeps working if the service shuts down.',
            '**Security and privacy by default**: servers need not see plaintext.',
            '**You retain ultimate ownership and control** of your data.'
          ]
        },
        {
          type: 'p',
          text: 'CRDTs make 1–4 possible without a central authority. 5–7 are architecture decisions: open formats, local storage as the source of truth, and servers that relay and store rather than own.'
        }
      ]
    },
    {
      id: 'layers',
      title: 'The layers of a local-first app',
      blocks: [
        {
          type: 'compare',
          caption: 'Layers and typical choices',
          head: ['Layer', 'Responsibility', 'Examples'],
          rows: [
            ['Document model', 'CRDT types and merge rules', 'Yjs, Automerge, Loro'],
            [
              'Local persistence',
              'Store updates/snapshots durably on device',
              "IndexedDB, OPFS (the browser's origin private file system), SQLite (mobile/desktop), y-indexeddb, automerge-repo storage adapters"
            ],
            ['Sync protocol', 'Find and exchange missing updates', 'Yjs sync step 1/2, Automerge sync protocol'],
            ['Transport', 'Move bytes between peers', 'WebSocket to a relay, WebRTC, BroadcastChannel between tabs'],
            [
              'Sync server (optional)',
              'Relay, store, back up, authorize',
              'y-websocket server, Hocuspocus, automerge-repo sync server, PartyKit-style rooms'
            ],
            [
              'Presence',
              'Ephemeral state: cursors, selections, who is online',
              'y-protocols awareness, ephemeral messages'
            ],
            ['App state', 'UI derived from the document', 'Subscribe to document change events']
          ]
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'client-setup.ts',
          code: "import * as Y from 'yjs';\nimport { IndexeddbPersistence } from 'y-indexeddb';\nimport { WebsocketProvider } from 'y-websocket';\n\nconst notes = new Y.Doc();\n\n// 1. Local persistence first: the app works before (and without) the network.\nconst local = new IndexeddbPersistence('doc-42', notes);\nlocal.on('synced', () => render(notes));\n\n// 2. Network sync to a relay server, room = document id.\nconst remote = new WebsocketProvider('wss://sync.example.com', 'doc-42', notes);\n\n// 3. Presence lives beside the document, not inside it.\nremote.awareness.setLocalStateField('user', { name: 'Alice', color: '#3EE6C1' });\nremote.awareness.on('change', () => {\n  const people = [...remote.awareness.getStates().values()].map((state) => state.user);\n  renderPresence(people);\n});\n\nnotes.on('update', () => render(notes));\n\ndeclare function render(shown: Y.Doc): void;\ndeclare function renderPresence(users: unknown[]): void;"
        },
        {
          type: 'flow',
          title: 'Opening a document in a local-first app',
          nodes: [
            {
              id: 'open',
              label: 'Open doc',
              sub: 'id doc-42',
              col: 0,
              row: 1,
              tone: 'plain'
            },
            {
              id: 'idb',
              label: 'IndexedDB',
              sub: 'load updates',
              col: 1,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'ui',
              label: 'Render',
              sub: 'instant, offline OK',
              col: 2,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'ws',
              label: 'Connect relay',
              sub: 'WebSocket',
              col: 1,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'hs',
              label: 'Handshake',
              sub: 'state vectors',
              col: 2,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'live',
              label: 'Live updates',
              sub: 'both directions',
              col: 3,
              row: 1,
              tone: 'red'
            },
            {
              id: 'save',
              label: 'Persist',
              sub: 'every update',
              col: 4,
              row: 1,
              tone: 'yellow'
            }
          ],
          edges: [
            {
              id: 'e1',
              from: 'open',
              to: 'idb'
            },
            {
              id: 'e2',
              from: 'idb',
              to: 'ui'
            },
            {
              id: 'e3',
              from: 'open',
              to: 'ws'
            },
            {
              id: 'e4',
              from: 'ws',
              to: 'hs'
            },
            {
              id: 'e5',
              from: 'hs',
              to: 'live'
            },
            {
              id: 'e6',
              from: 'ui',
              to: 'live'
            },
            {
              id: 'e7',
              from: 'live',
              to: 'save'
            }
          ],
          steps: [
            {
              title: 'Open by id',
              text: 'The app knows a document id. Nothing about opening it requires the network.',
              nodes: ['open']
            },
            {
              title: 'Load from local storage',
              text: 'Stored updates (or a snapshot plus later updates) are read from IndexedDB and applied to an empty Y.Doc.',
              nodes: ['idb'],
              edges: ['e1']
            },
            {
              title: 'Render immediately',
              text: 'The UI shows the last state this device knew. No spinner. The user can start editing.',
              nodes: ['ui'],
              edges: ['e2']
            },
            {
              title: 'Connect in parallel',
              text: 'Meanwhile the provider opens a WebSocket to the relay for room doc-42. If it fails, the app keeps working and retries.',
              nodes: ['ws'],
              edges: ['e3']
            },
            {
              title: 'Exchange what each side is missing',
              text: 'Sync step 1 sends a state vector; step 2 returns the missing updates. Offline edits made in the meantime are included.',
              nodes: ['hs'],
              edges: ['e4']
            },
            {
              title: 'Steady state',
              text: 'Local edits are applied, persisted and broadcast; remote updates are applied, persisted and rendered. Local storage stays the source of truth.',
              nodes: ['live', 'save'],
              edges: ['e5', 'e6', 'e7']
            }
          ]
        }
      ]
    },
    {
      id: 'protocols',
      title: 'Sync protocols',
      blocks: [
        {
          type: 'p',
          text: "**Yjs (y-protocols)** uses three message types over any transport: *SyncStep1* (my state vector), *SyncStep2* (the update you are missing, computed from your state vector) and *Update* (an incremental update after a local change). Each side sends SyncStep1 on connect and answers the other's SyncStep1 with SyncStep2. The exchange takes one round trip."
        },
        {
          type: 'p',
          text: "**Automerge**'s sync protocol works on its change DAG. Each peer keeps a small sync state per peer. Messages carry the sender's current **heads** (latest change hashes), the hashes it **needs**, and a **Bloom filter** summarizing the changes it has since the last heads both sides agreed on. The receiver sends any changes not in the filter. A few rounds may be needed when histories diverged widely; false positives in the filter are resolved by explicit need requests (approximate description; see the Automerge sync docs)."
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Why a Bloom filter',
          text: 'Automerge history is a set of hashed changes without a compact per-replica counter like Yjs\'s state vector. Listing every hash would be large. A Bloom filter compresses "here is roughly what I have" into a few bytes per change, at the cost of occasional false positives that the protocol corrects.'
        }
      ]
    },
    {
      id: 'presence',
      title: 'Presence is not document state',
      blocks: [
        {
          type: 'p',
          text: 'Cursors, selections, "Alice is typing" and who is online change constantly and are worthless after the session. Storing them in the CRDT would bloat history forever. Libraries keep them in a separate **ephemeral** channel. Yjs\'s awareness protocol keeps a map clientID → JSON state with a per-client counter; peers rebroadcast periodically, and a client whose state hasn\'t been renewed for about 30 seconds is considered offline and removed.'
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'Persist edits, broadcast presence',
          text: 'If losing it on reload is fine, it is presence: send it over the ephemeral channel. If the user would be upset to lose it, it belongs in the document.'
        }
      ]
    },
    {
      id: 'servers',
      title: 'Sync servers: relay, store, authorize',
      blocks: [
        {
          type: 'p',
          text: "Peer-to-peer sounds ideal, but browsers can't accept incoming connections, NAT (network address translation) traversal is unreliable, and two peers are rarely online at the same time. Most local-first products use a server anyway, with a narrower job than a traditional backend:"
        },
        {
          type: 'list',
          items: [
            '**Relay**: forward updates between connected clients in the same room.',
            '**Store**: keep the document so a client can sync when no other peer is online, and as a backup.',
            '**Authorize**: decide who may connect to a document and whether they may write.',
            '**Compact**: merge many small updates into one, and serve snapshots for fast first load.'
          ]
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'tiny-relay.ts',
          code: "// A minimal persistent relay. Real deployments use y-websocket/Hocuspocus,\n// which add the y-protocols framing, awareness and auth hooks.\nimport { WebSocketServer, type WebSocket } from 'ws';\nimport * as Y from 'yjs';\n\ntype Room = { document: Y.Doc; peers: Set<WebSocket> };\nconst rooms = new Map<string, Room>();\n\nconst server = new WebSocketServer({ port: 1234 });\nserver.on('connection', async (socket, request) => {\n  const roomId = new URL(request.url ?? '/', 'http://relay.example').searchParams.get('doc');\n  if (!roomId || !(await canAccess(request, roomId))) return socket.close(4003, 'forbidden');\n\n  let room = rooms.get(roomId);\n  if (!room) {\n    room = { document: await loadDocument(roomId), peers: new Set() };\n    rooms.set(roomId, room);\n  }\n  room.peers.add(socket);\n\n  // Send everything the server has; the client merges and replies with its own.\n  socket.send(Y.encodeStateAsUpdate(room.document));\n\n  socket.on('message', (payload: Buffer) => {\n    const update = new Uint8Array(payload);\n    Y.applyUpdate(room!.document, update); // idempotent: duplicates are no-ops\n    void saveUpdate(roomId, update);\n    for (const peer of room!.peers) if (peer !== socket) peer.send(update);\n  });\n  socket.on('close', () => room!.peers.delete(socket));\n});\n\ndeclare function canAccess(request: unknown, roomId: string): Promise<boolean>;\ndeclare function loadDocument(roomId: string): Promise<Y.Doc>;\ndeclare function saveUpdate(roomId: string, update: Uint8Array): Promise<void>;",
          note: "The client side of this toy protocol: on connect, apply the server's update, then send Y.encodeStateAsUpdate(doc) so offline edits reach the server; afterwards forward each local update."
        },
        {
          type: 'flow',
          title: 'A relay server with storage and access control',
          nodes: [
            {
              id: 'c1',
              label: 'Client A',
              sub: 'token for doc-42',
              col: 0,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'c2',
              label: 'Client B',
              sub: 'read-only token',
              col: 0,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'auth',
              label: 'Auth check',
              sub: 'room + role',
              col: 1,
              row: 1,
              tone: 'red'
            },
            {
              id: 'room',
              label: 'Room doc-42',
              sub: 'in-memory Y.Doc',
              col: 2,
              row: 1,
              tone: 'plain'
            },
            {
              id: 'db',
              label: 'Storage',
              sub: 'updates + snapshot',
              col: 3,
              row: 0,
              tone: 'plain'
            },
            {
              id: 'fan',
              label: 'Fan-out',
              sub: 'to other peers',
              col: 3,
              row: 2,
              tone: 'plain'
            },
            {
              id: 'cmp',
              label: 'Compaction',
              sub: 'merge updates',
              col: 4,
              row: 0,
              tone: 'plain'
            }
          ],
          edges: [
            {
              id: 'e1',
              from: 'c1',
              to: 'auth'
            },
            {
              id: 'e2',
              from: 'c2',
              to: 'auth'
            },
            {
              id: 'e3',
              from: 'auth',
              to: 'room'
            },
            {
              id: 'e4',
              from: 'room',
              to: 'db'
            },
            {
              id: 'e5',
              from: 'room',
              to: 'fan'
            },
            {
              id: 'e6',
              from: 'db',
              to: 'cmp'
            }
          ],
          steps: [
            {
              title: 'Clients present credentials',
              text: "Each connection names a document and carries a token. Client B's token only grants read access.",
              nodes: ['c1', 'c2']
            },
            {
              title: 'Authorize the connection',
              text: 'The server checks the token before joining the room. With CRDTs, access control is usually per document: who may read it, who may write to it.',
              nodes: ['auth'],
              edges: ['e1', 'e2']
            },
            {
              title: 'Join the room',
              text: 'The room holds a live copy of the document. New clients receive what they are missing.',
              nodes: ['room'],
              edges: ['e3']
            },
            {
              title: 'Enforce write permissions',
              text: 'Updates from a read-only connection are dropped instead of applied. This is the main enforcement point; a peer-to-peer system without a server has no such choke point.',
              nodes: ['auth', 'room']
            },
            {
              title: 'Store and forward',
              text: 'Accepted updates are persisted and sent to every other peer in the room.',
              nodes: ['db', 'fan'],
              edges: ['e4', 'e5']
            },
            {
              title: 'Compact',
              text: 'Periodically the server merges stored updates into one (Yjs: Y.mergeUpdates, or encode the whole doc). First loads then fetch one blob instead of thousands of tiny updates.',
              nodes: ['cmp'],
              edges: ['e6']
            }
          ]
        }
      ]
    },
    {
      id: 'permissions',
      title: 'Permissions are the hard part',
      blocks: [
        {
          type: 'p',
          text: 'A traditional backend validates every write: "only the owner may change the price". A relay that just merges CRDT updates can\'t easily do this, because an update is an opaque batch of low-level item insertions, and the write is already final on the client that made it. Options, from simplest to most ambitious:'
        },
        {
          type: 'list',
          items: [
            "**Per-document access**: split data into documents along permission boundaries (one doc per project, per user's private notes). Enforce read/write per doc at the server.",
            '**Validate by decoding**: the server applies the update to its copy, inspects the resulting change, and rejects updates that touch forbidden parts. Possible, but rejected updates leave the client diverged, and you must handle resync.',
            '**End-to-end encryption**: the server stores only ciphertext and cannot read or validate; clients share keys. Revoking access means rotating keys for future data; anything already synced stays readable to whoever had it.',
            "**Signed, capability-based updates**: each update is signed and carries a proof of authority that every replica can check (research: Ink & Switch's Keyhive). Enforcement then works without a trusted server."
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'You cannot un-share',
          text: 'Once a replica has received data, it has it. Removing someone from a document stops future updates; it does not erase their local copy or history. Design sharing defaults and document boundaries with that in mind.'
        }
      ]
    },
    {
      id: 'storage-migration',
      title: 'Storage, compaction and schema changes',
      blocks: [
        {
          type: 'p',
          text: 'Typical local storage keeps a **snapshot** plus a log of **incremental updates** since the snapshot. Writes append (cheap, crash-safe); on load you apply the snapshot then the updates; occasionally you write a fresh snapshot and truncate the log. Automerge exposes this directly (`save` for a full compacted document, `saveIncremental` for the changes since the last save); y-indexeddb stores updates and periodically merges them.'
        },
        {
          type: 'p',
          text: 'Schema changes are harder than in a server database, because old clients with old code may keep editing for months and their edits must still merge. Practical rules:'
        },
        {
          type: 'list',
          items: [
            '**Only add**: new optional fields, new keys. Never rename or repurpose a field; add a new one and read both.',
            '**Version the document** (a `schemaVersion` key) and let new code upgrade in place lazily, writing the new fields alongside the old.',
            '**Translate at the edges**: Ink & Switch\'s Cambria project explores bidirectional "lenses" that translate between schema versions so old and new clients can co-edit.',
            '**Gate breaking changes**: if you truly must break, refuse to sync with clients below a minimum version and ask them to update.'
          ]
        }
      ]
    },
    {
      id: 'recap',
      title: 'Recap',
      blocks: [
        {
          type: 'keyterms',
          terms: [
            {
              term: 'Local-first',
              def: 'Local storage is the source of truth; network sync is an optimization and a collaboration channel.'
            },
            {
              term: 'SyncStep1 / SyncStep2',
              def: 'Yjs handshake: send state vector; reply with the missing update.'
            },
            {
              term: 'Awareness',
              def: 'Ephemeral presence state with timeouts, kept outside the document.'
            },
            {
              term: 'Relay server',
              def: 'Routes, stores, compacts and authorizes, but does not decide merges.'
            },
            {
              term: 'Permission boundary',
              def: 'Split documents so each has one access policy the server can enforce.'
            },
            {
              term: 'Cambria lens',
              def: 'A bidirectional translation between schema versions.'
            }
          ]
        },
        {
          type: 'h3',
          text: 'Next'
        },
        {
          type: 'p',
          text: 'Module 8 asks the uncomfortable question: when should you not use CRDTs at all, and what do hybrid designs look like?'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'A Yjs client reconnects after a week offline. What does it send first?',
          options: [
            'Its entire document',
            'Its state vector (SyncStep1)',
            'A list of every item id it has',
            'Nothing; it waits for the server'
          ],
          answer: 1,
          explain:
            "It sends its state vector. The server replies with SyncStep2 containing exactly the missing updates, and the client does the same for the server's state vector, so the offline edits travel too.",
          conceptId: 'local-first-ideals'
        },
        {
          type: 'check',
          q: 'Why does Yjs awareness use timeouts instead of an explicit "I left" message only?',
          options: [
            'Timeouts are cheaper to encode',
            'Clients often disappear without saying goodbye (closed laptop, lost network)',
            'CRDTs cannot represent removal',
            'Awareness is stored on the server'
          ],
          answer: 1,
          explain:
            'A client that vanishes cannot send a leave message. Periodic renewal plus a timeout lets everyone else drop stale cursors.',
          conceptId: 'sync-server-role'
        },
        {
          type: 'check',
          q: 'Your app has a team document where only admins may edit the "billing" section. What is the most robust local-first design?',
          options: [
            'Keep billing in the same CRDT doc and trust clients',
            'Put billing in a separate document that only admins can write, enforced at the sync server',
            'Use LWW so admin edits win',
            'Encrypt the billing section with the team key'
          ],
          answer: 1,
          explain:
            'Splitting along the permission boundary gives a clean enforcement point: the server rejects non-admin writes to that document entirely. Trusting clients or LWW enforces nothing, and a shared team key lets every member write.',
          conceptId: 'ephemeral-presence'
        },
        {
          type: 'check',
          q: 'You want to rename `title` to `name` in a shared document. Old clients are still in use. What is the safe approach?',
          options: [
            'Rename the key in a migration on the server',
            'Write both `title` and `name` from new clients, read `name` falling back to `title`, and keep doing so until old clients are gone',
            'Delete `title` and set `name` on first open',
            'Use LWW between the two keys'
          ],
          answer: 1,
          explain:
            'Old clients still read and write `title`. Dual-writing and dual-reading keeps both generations working until you can retire the old field.',
          conceptId: 'ephemeral-presence'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['local-first-ideals', 'sync-server-role', 'ephemeral-presence'],
  glossary: []
};
