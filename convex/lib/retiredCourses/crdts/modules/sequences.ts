import type { ModulePack } from '../../../courseSchema';

export const sequencesModule: ModulePack = {
  id: 'sequences',
  n: 5,
  title: 'Sequence CRDTs for text',
  kicker: 'RGA, Logoot/LSEQ, YATA, Fugue, tombstones',
  minutes: 40,
  summary:
    'Collaborative text is the hardest common CRDT. Indexes shift under concurrent edits, so every character needs a stable identity and a deterministic place relative to its neighbors.',
  sections: [
    {
      id: 'indexes',
      title: "Why indexes don't work",
      blocks: [
        {
          type: 'p',
          text: "A naive text op says \"insert 'x' at index 3\". If Alice inserts at index 3 while Bob concurrently deletes index 1, Alice's index now points one character too far on Bob's replica. Indexes are relative to a document state, and concurrent replicas have different states."
        },
        {
          type: 'p',
          text: 'Operational transformation fixes this by rewriting indexes against concurrent ops. Sequence CRDTs fix it differently: **give every character a unique, immutable id**, and express inserts relative to ids ("insert \'x\' after character A:17") instead of positions. Ids never shift, so concurrent ops refer to the same things on every replica.'
        },
        {
          type: 'p',
          text: 'Two questions remain, and the main algorithms answer them differently: where exactly does a new character go when several replicas insert at the same spot concurrently, and what happens to deleted characters that others may still reference?'
        },
        {
          type: 'callout',
          kind: 'analogy',
          title: 'Pins, not page numbers',
          text: 'Telling someone "add a note on page 12" breaks if they inserted pages. Telling them "add a note right after the paragraph that starts \'Chapter 3\'" keeps working. Sequence CRDTs pin every edit to an anchor that never moves.'
        }
      ]
    },
    {
      id: 'rga',
      title: 'RGA: insert after an id, newest first',
      blocks: [
        {
          type: 'p',
          text: '[[rga|RGA]] (Replicated Growable Array, Roh et al. 2011) stores characters in a list. Each has an id (Lamport counter, replica id). An insert names the id of the character it goes after. To integrate an insert: find the reference character, then **skip past every following character whose id is greater** than the new one, and insert there. Deletes only mark a character as a **tombstone**; it stays in the list so later inserts can still reference it.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'rga.ts',
          code: "type Id = { counter: number; replica: string }; // Lamport counter, replica\nconst isGreater = (left: Id, right: Id) =>\n  left.counter > right.counter || (left.counter === right.counter && left.replica > right.replica);\nconst isSame = (left: Id | null, right: Id | null) =>\n  !!left && !!right && left.counter === right.counter && left.replica === right.replica;\n\ntype Character = { id: Id; character: string; deleted: boolean };\nexport type Op =\n  | { kind: 'insert'; id: Id; after: Id | null; character: string }\n  | { kind: 'delete'; id: Id };\n\nexport class RGA {\n  private characters: Character[] = [];\n  private clock = 0;\n  constructor(private replica: string) {}\n\n  /** Local insert at a visible position (0 = start). Returns the op to broadcast. */\n  insert(position: number, character: string): Op {\n    const visible = this.characters.filter((entry) => !entry.deleted);\n    const after = position === 0 ? null : visible[position - 1].id;\n    const op: Op = { kind: 'insert', id: { counter: ++this.clock, replica: this.replica }, after, character };\n    this.apply(op);\n    return op;\n  }\n\n  remove(position: number): Op {\n    const op: Op = { kind: 'delete', id: this.characters.filter((entry) => !entry.deleted)[position].id };\n    this.apply(op);\n    return op;\n  }\n\n  /** Requires causal delivery: the referenced character must already exist. */\n  apply(op: Op) {\n    if (op.kind === 'delete') {\n      const target = this.characters.find((entry) => isSame(entry.id, op.id));\n      if (target) target.deleted = true;\n      return;\n    }\n    if (this.characters.some((entry) => isSame(entry.id, op.id))) return; // duplicate\n    this.clock = Math.max(this.clock, op.id.counter);\n    let slot = op.after ? this.characters.findIndex((entry) => isSame(entry.id, op.after)) + 1 : 0;\n    while (slot < this.characters.length && isGreater(this.characters[slot].id, op.id)) slot++;\n    this.characters.splice(slot, 0, { id: op.id, character: op.character, deleted: false });\n  }\n\n  text() {\n    return this.characters.filter((entry) => !entry.deleted).map((entry) => entry.character).join('');\n  }\n}\n\n// Two replicas insert at the same spot concurrently.\nconst alice = new RGA('A');\nconst bob = new RGA('B');\nconst first = alice.insert(0, 'H');\nbob.apply(first);\nconst fromAlice = alice.insert(1, 'a'); // id {counter:2, replica:'A'}\nconst fromBob = bob.insert(1, 'o');     // id {counter:2, replica:'B'}\nalice.apply(fromBob);\nbob.apply(fromAlice);\nconsole.log(alice.text(), bob.text()); // \"Hoa\" \"Hoa\": B > A breaks the tie, newest/greatest goes first"
        },
        {
          type: 'flow',
          title: 'Integrating concurrent inserts in RGA',
          nodes: [
            {
              id: 'h',
              label: '"H"',
              sub: 'id 1A',
              col: 0,
              row: 1,
              tone: 'plain'
            },
            {
              id: 'xa',
              label: 'Alice inserts "a"',
              sub: 'id 2A, after 1A',
              col: 1,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'yb',
              label: 'Bob inserts "o"',
              sub: 'id 2B, after 1A',
              col: 1,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'skip',
              label: 'Skip rule',
              sub: 'skip ids > mine',
              col: 2,
              row: 1,
              tone: 'plain'
            },
            {
              id: 'ra',
              label: 'Alice applies 2B',
              sub: 'H a → H o a',
              col: 3,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'rb',
              label: 'Bob applies 2A',
              sub: 'H o → H o a',
              col: 3,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'out',
              label: 'Both',
              sub: '"Hoa"',
              col: 4,
              row: 1,
              tone: 'red'
            }
          ],
          edges: [
            {
              id: 'e1',
              from: 'h',
              to: 'xa'
            },
            {
              id: 'e2',
              from: 'h',
              to: 'yb'
            },
            {
              id: 'e3',
              from: 'xa',
              to: 'skip'
            },
            {
              id: 'e4',
              from: 'yb',
              to: 'skip'
            },
            {
              id: 'e5',
              from: 'skip',
              to: 'ra'
            },
            {
              id: 'e6',
              from: 'skip',
              to: 'rb'
            },
            {
              id: 'e7',
              from: 'ra',
              to: 'out'
            },
            {
              id: 'e8',
              from: 'rb',
              to: 'out'
            }
          ],
          steps: [
            {
              title: 'Shared prefix',
              text: 'Both replicas hold "H" with id 1A (Lamport 1, replica A).',
              nodes: ['h']
            },
            {
              title: 'Concurrent inserts at the same anchor',
              text: 'Alice types "a" after H; it gets id 2A. Bob, concurrently, types "o" after H; it gets id 2B. Both ops say "after 1A".',
              nodes: ['xa', 'yb'],
              edges: ['e1', 'e2']
            },
            {
              title: 'The integration rule',
              text: 'Start right after the anchor and skip over existing characters whose id is greater than the new one. Ids compare by counter, then replica: 2B > 2A.',
              nodes: ['skip'],
              edges: ['e3', 'e4']
            },
            {
              title: 'Alice receives "o" (2B)',
              text: 'After H sits "a" (2A). Is 2A > 2B? No, so stop and insert before it: "Hoa".',
              nodes: ['ra'],
              edges: ['e5']
            },
            {
              title: 'Bob receives "a" (2A)',
              text: 'After H sits "o" (2B). 2B > 2A, so skip it. End of list: insert there: "Hoa".',
              nodes: ['rb'],
              edges: ['e6']
            },
            {
              title: 'Same answer, no coordination',
              text: 'Both replicas computed "Hoa" from ids alone. The skip rule also keeps a run of characters typed by one user together, because each new character in a run has a higher id than the one before.',
              nodes: ['out'],
              edges: ['e7', 'e8']
            }
          ]
        }
      ]
    },
    {
      id: 'logoot',
      title: 'Logoot and LSEQ: dense identifiers',
      blocks: [
        {
          type: 'p',
          text: 'A different family gives each character a **position identifier** from a dense, totally ordered space, so that between any two ids there is always room for another. Think fractional indexing: insert between 0.5 and 0.6 by picking 0.55. **Logoot** (Weiss, Urso and Molli 2009) uses lists of (digit, replica) pairs compared lexicographically; LSEQ (Logoot with an adaptive choice of digits; Nédelec et al. 2013) chooses digits with an adaptive strategy so ids stay short for common editing patterns. **Treedoc** uses paths in a binary tree.'
        },
        {
          type: 'p',
          text: 'The appeal: the document is just characters sorted by id. No anchors, no tombstones needed for ordering (deletes remove the entry). The costs: ids can grow long in heavily edited regions, and these algorithms suffer badly from interleaving.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'fractional-ids.ts',
          code: '// Simplified Logoot-style ids: arrays of [digit, replica], compared lexicographically.\ntype Position = [number, string][];\nconst BASE = 100;\n\nexport function compare(left: Position, right: Position): number {\n  for (let depth = 0; depth < Math.min(left.length, right.length); depth++) {\n    if (left[depth][0] !== right[depth][0]) return left[depth][0] - right[depth][0];\n    if (left[depth][1] !== right[depth][1]) return left[depth][1] < right[depth][1] ? -1 : 1;\n  }\n  return left.length - right.length;\n}\n\n/** Allocate a position strictly between lower and upper (upper may be undefined = end). */\nexport function between(lower: Position, upper: Position | undefined, replica: string): Position {\n  const allocated: Position = [];\n  for (let depth = 0; ; depth++) {\n    const low = lower[depth]?.[0] ?? 0;\n    const high = upper?.[depth]?.[0] ?? BASE;\n    if (high - low > 1) {\n      allocated.push([low + 1 + Math.floor(Math.random() * (high - low - 1)), replica]);\n      return allocated;\n    }\n    allocated.push(lower[depth] ?? [0, replica]); // no room at this depth: copy and go deeper\n  }\n}',
          note: 'Random choice inside the gap is what makes concurrent typing interleave: two users inserting words at the same spot get positions scattered through the same interval.'
        }
      ]
    },
    {
      id: 'interleaving',
      title: 'The interleaving anomaly',
      blocks: [
        {
          type: 'p',
          text: 'Kleppmann, Gomes, Mulligan and Beresford (2019) named a correctness problem beyond convergence. Alice types "Hello" and Bob concurrently types "World" at the same position. Every replica converges, but the result might be "HWeolrllod": the two runs are interleaved character by character. Logoot and LSEQ interleave in this forward-typing case. RGA keeps forward-typed runs together but can interleave text typed backwards (each character inserted before the previous one). Treedoc and naive fractional indexing can interleave too.'
        },
        {
          type: 'p',
          text: "**Fugue** (Weidner, Gentle and Kleppmann, 2023) is designed to be *maximally non-interleaving*: it treats the document as a tree where each character is a left or right child of an existing character, and orders concurrent siblings so that runs from one user stay contiguous in both forward and backward typing. It is used in Loro's text type."
        },
        {
          type: 'compare',
          caption: 'Sequence algorithms at a glance',
          head: ['Algorithm', 'Anchor', 'Forward interleaving', 'Backward interleaving', 'Notable users'],
          rows: [
            ['Logoot / LSEQ', 'Dense position id', 'Yes', 'Yes', 'Research systems'],
            ['RGA', 'Left neighbor id', 'No', 'Can interleave', 'Automerge (RGA-like list)'],
            ['[[yata|YATA]]', 'Left and right origin', 'No', 'Mostly no (edge cases exist)', 'Yjs'],
            ['Fugue', 'Left or right parent in a tree', 'No', 'No (maximal non-interleaving)', 'Loro'],
            [
              'Eg-walker',
              'Event graph replayed into a temporary CRDT',
              'Depends on the CRDT used inside (Fugue-like)',
              'No',
              'Diamond Types'
            ]
          ]
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Convergence is necessary, not sufficient',
          text: 'Every algorithm in that table converges. They differ in whether the converged text is what humans meant. When you evaluate a CRDT, ask what its concurrent edits produce, not just whether replicas agree.'
        }
      ]
    },
    {
      id: 'yata',
      title: 'YATA: the algorithm inside Yjs',
      blocks: [
        {
          type: 'p',
          text: "**YATA** (Nicolaescu, Jahns, Derntl and Klamma, 2016) is the algorithm Yjs implements. Each inserted item remembers both its **origin** (the item to its left when it was inserted) and its **rightOrigin** (the item to its right). To integrate a new item, Yjs scans the items currently between origin and rightOrigin. Any of them are concurrent insertions at the same spot, and YATA's rules order them using their own origins and, as a final tiebreak, client ids."
        },
        {
          type: 'flow',
          title: 'YATA integration (simplified)',
          nodes: [
            {
              id: 'l',
              label: 'origin',
              sub: 'left at insert time',
              col: 0,
              row: 1,
              tone: 'plain'
            },
            {
              id: 'r',
              label: 'rightOrigin',
              sub: 'right at insert time',
              col: 4,
              row: 1,
              tone: 'plain'
            },
            {
              id: 'new',
              label: 'New item',
              sub: 'client 7, clock 12',
              col: 2,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'c1',
              label: 'Conflict 1',
              sub: 'same origin',
              col: 1,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'c2',
              label: 'Conflict 2',
              sub: 'origin = Conflict 1',
              col: 2,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'c3',
              label: 'Conflict 3',
              sub: 'same origin',
              col: 3,
              row: 2,
              tone: 'purple'
            },
            {
              id: 'place',
              label: 'Insert here',
              sub: 'deterministic slot',
              col: 3,
              row: 0,
              tone: 'red'
            }
          ],
          edges: [
            {
              id: 'e0',
              from: 'l',
              to: 'c1'
            },
            {
              id: 'e1',
              from: 'c1',
              to: 'c2'
            },
            {
              id: 'e2',
              from: 'c2',
              to: 'c3'
            },
            {
              id: 'e3',
              from: 'c3',
              to: 'r'
            },
            {
              id: 'e4',
              from: 'new',
              to: 'place'
            }
          ],
          steps: [
            {
              title: 'An item records two anchors',
              text: 'When a user types, Yjs creates an item with id (clientID, clock) and stores origin = left neighbor and rightOrigin = right neighbor at that moment.',
              nodes: ['new', 'l', 'r']
            },
            {
              title: 'Find the conflict zone',
              text: 'On another replica, items may already sit between origin and rightOrigin. They were inserted concurrently into the same gap.',
              nodes: ['c1', 'c2', 'c3'],
              edges: ['e0', 'e1', 'e2', 'e3']
            },
            {
              title: 'Items with the same origin',
              text: "For an item with the same origin as the new one, order by client id: the lower client id goes left (approximate rule; see Yjs's Item.integrate for exact detail).",
              nodes: ['c1', 'c3']
            },
            {
              title: 'Items anchored inside the zone',
              text: "An item whose origin is another conflicting item (Conflict 2 hangs off Conflict 1) belongs to that item's run, so the new item is placed relative to the whole run, not in its middle. This keeps runs together.",
              nodes: ['c2']
            },
            {
              title: 'Place and link',
              text: 'The new item is spliced into the doubly linked list at the slot the rules select. Every replica scanning the same items with the same rules picks the same slot.',
              nodes: ['place'],
              edges: ['e4']
            },
            {
              title: 'Why two anchors',
              text: 'Storing rightOrigin as well as origin gives YATA enough information to avoid most interleaving that left-only schemes allow. The cost is one more id per item, which Yjs compresses heavily.',
              nodes: ['l', 'r']
            }
          ]
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Runs, not characters',
          text: 'Yjs does not store one object per character. Consecutive characters typed by the same client with consecutive clocks are merged into one item holding a string, and split only when an edit lands in the middle. A document with a million characters typed in long runs may hold only thousands of items. This is a large part of why Yjs is fast.'
        }
      ]
    },
    {
      id: 'gc',
      title: 'Tombstones and garbage collection',
      blocks: [
        {
          type: 'p',
          text: 'Tombstoning means a document never shrinks: delete a 10 MB paste and the ids (and possibly content) remain. Libraries reduce the cost in layers:'
        },
        {
          type: 'list',
          items: [
            '**Drop deleted content, keep ids**: Yjs (with `doc.gc` enabled, the default) replaces the content of deleted items with lightweight garbage-collection markers; the ids and lengths stay so later ops can still be positioned.',
            '**Compress runs**: a deleted run of 10,000 characters by one client is one range, not 10,000 records.',
            '**Compact after stability**: once every replica has seen a delete (causal stability, module 4), its tombstone can in principle be removed entirely. In open systems where any old replica may reappear, few libraries do this automatically.',
            '**Snapshot and rebase**: some apps periodically start a new document from the current text and tell clients to discard history, trading away merges with very old offline replicas.'
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'History is a feature and a liability',
          text: 'Keeping every operation enables time travel, blame and offline merges from months ago. It also means deleted content may still be recoverable from the stored history. If users delete secrets, make sure your library and storage actually purge content, not just hide it.'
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
              term: 'Stable character id',
              def: 'Unique (replica, counter) per character so edits reference identities, not shifting indexes.'
            },
            {
              term: 'RGA',
              def: 'Insert after a left anchor; skip greater ids; tombstone deletes.'
            },
            {
              term: 'Logoot / LSEQ',
              def: 'Dense position identifiers; simple but interleave concurrent runs.'
            },
            {
              term: 'YATA',
              def: "Left and right origins; Yjs's algorithm; items merged into runs."
            },
            {
              term: 'Fugue',
              def: 'Tree-based ordering designed for maximal non-interleaving; used by Loro.'
            },
            {
              term: 'Interleaving anomaly',
              def: 'Concurrent runs merged character by character: converged but unintended.'
            },
            {
              term: 'Tombstone',
              def: 'Deleted element kept so it can still be referenced.'
            }
          ]
        },
        {
          type: 'h3',
          text: 'Next'
        },
        {
          type: 'p',
          text: 'Text is one type. Real apps need maps, lists and text nested inside each other. Module 6 looks at how Automerge, Yjs, Loro and Diamond Types build whole documents.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'In RGA, why are deleted characters kept as tombstones instead of being removed from the list?',
          options: [
            'To support undo',
            'Concurrent or delayed inserts may reference them as their anchor',
            'Because the list is append-only on disk',
            'To keep the document size constant'
          ],
          answer: 1,
          explain:
            'An insert that arrives later may say "after character 7B". If 7B had been physically removed, the replica could not place the new character consistently with others.',
          conceptId: 'unique-position-ids'
        },
        {
          type: 'check',
          q: 'Alice types "cat" and Bob types "dog" at the same position at the same time. The CRDT converges to "cdaotg". What is this?',
          options: ['A convergence bug', 'An interleaving anomaly', 'A tombstone leak', 'Clock skew'],
          answer: 1,
          explain:
            'Replicas agree, so convergence held. The problem is that concurrent runs were merged character by character, which no user intended.',
          conceptId: 'interleaving-anomaly'
        },
        {
          type: 'check',
          q: 'Yjs garbage collection is on. A user deletes a long paragraph. What remains in the document?',
          options: [
            'Nothing; the items are removed',
            'The full deleted text, marked deleted',
            'Compact markers preserving the ids and lengths of the deleted items, without their content',
            'A copy in a separate undo log'
          ],
          answer: 2,
          explain:
            'With garbage collection on, Yjs drops deleted content but keeps enough structure (ids and lengths) for concurrent and future ops to be integrated correctly.',
          conceptId: 'tombstone-collection'
        },
        {
          type: 'check',
          q: 'Why do Logoot-style algorithms not need tombstones to order characters?',
          options: [
            "Every character's position id alone determines its order, so nothing else references deleted characters",
            'They use vector clocks instead',
            'They never delete characters',
            'They rely on a server'
          ],
          answer: 0,
          explain:
            'Order comes from comparing position ids directly, not from anchors. (They may still need to remember deletes to stay idempotent when an insert and its delete arrive out of order.)',
          conceptId: 'tombstone-collection'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['unique-position-ids', 'interleaving-anomaly', 'tombstone-collection'],
  glossary: [
    {
      id: 'rga',
      term: 'RGA (Replicated Growable Array)',
      definition: 'A text algorithm where each character records which character it was inserted after.'
    },
    {
      id: 'yata',
      term: 'YATA',
      definition:
        'The text algorithm inside Yjs, where each character records its left and right neighbours at the time it was inserted.'
    }
  ]
};
