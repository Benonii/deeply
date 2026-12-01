import type { Challenge } from '../../courseSchema';

export const crdtsChallenges: Challenge[] = [
  {
    id: 'm1-1',
    topic: 'Why sync is hard',
    difficulty: 1,
    type: 'mcq',
    q: 'What does strong eventual consistency guarantee?',
    options: [
      'All replicas always show the same data',
      'Replicas that delivered the same updates have the same state',
      'Writes are linearizable',
      'Conflicts are reported to the user'
    ],
    answer: 1,
    explain:
      'SEC is about equal delivered updates implying equal state, with no coordination step. Replicas may differ while updates are still in flight.',
    conceptId: 'replica-divergence'
  },
  {
    id: 'm1-2',
    topic: 'Why sync is hard',
    difficulty: 2,
    type: 'mcq',
    q: 'Under PACELC, a local-first CRDT app that is fully connected trades what for what?',
    options: [
      'Availability for partition tolerance',
      'Consistency for lower latency',
      'Durability for speed',
      'Nothing; there is no trade without a partition'
    ],
    answer: 1,
    explain:
      'With no partition, the "else" branch of PACELC is latency vs consistency. Local-first writes return immediately and skip coordination, so they are not linearizable.',
    conceptId: 'replica-divergence'
  },
  {
    id: 'm1-3',
    topic: 'Why sync is hard',
    difficulty: 1,
    type: 'predict',
    q: "Two replicas both hold count = 10, both increment once offline, then sync by overwriting with the other's value. What is the final count?",
    options: ['10', '11', '12', '22'],
    answer: 1,
    explain:
      'Each has 11; overwriting with 11 gives 11 on both. One increment is lost. That is why counters need per-replica entries.',
    conceptId: 'replica-divergence'
  },
  {
    id: 'm1-4',
    topic: 'Why sync is hard',
    difficulty: 2,
    type: 'mcq',
    q: 'Which consistency model is the strongest that can remain available under partition?',
    options: [
      'Linearizability',
      'Sequential consistency',
      'Causal consistency (real-time causal)',
      'Snapshot isolation'
    ],
    answer: 2,
    explain:
      'Mahajan, Alvisi and Dahlin showed real-time causal consistency is the strongest model achievable with always-available, convergent replicas.',
    conceptId: 'replica-divergence'
  },
  {
    id: 'm2-1',
    topic: 'Time & causality',
    difficulty: 1,
    type: 'predict',
    q: "Replica B's Lamport clock is 4. It receives a message stamped 9. What is B's clock after the receive event?",
    options: ['5', '9', '10', '13'],
    answer: 2,
    explain: 'max(4, 9) + 1 = 10.',
    conceptId: 'happens-before'
  },
  {
    id: 'm2-2',
    topic: 'Time & causality',
    difficulty: 2,
    type: 'mcq',
    q: 'Event X has Lamport time 3 and event Y has Lamport time 8. What can you conclude?',
    options: ['X happened before Y', 'Y did not happen before X', 'They are concurrent', 'Nothing at all'],
    answer: 1,
    explain:
      'If Y → X then L(Y) < L(X), which is false. So Y did not happen before X. But X → Y is not implied: they could be concurrent.',
    conceptId: 'happens-before'
  },
  {
    id: 'm2-3',
    topic: 'Time & causality',
    difficulty: 2,
    type: 'predict',
    q: 'Compare vector clocks {A:2, B:3, C:1} and {A:2, B:3, C:4}.',
    options: ['First happened before second', 'Second happened before first', 'Concurrent', 'Equal'],
    answer: 0,
    explain: 'Every entry of the first is ≤ the second and C differs, so the first happened before the second.',
    conceptId: 'happens-before'
  },
  {
    id: 'm2-4',
    topic: 'Time & causality',
    difficulty: 3,
    type: 'mcq',
    q: 'What problem did dotted version vectors solve in Riak?',
    options: [
      'Clock skew between servers',
      'Sibling explosion and false concurrency when many clients write through few servers',
      'Slow anti-entropy',
      'Large vector clocks for reads'
    ],
    answer: 1,
    explain:
      "Server-keyed version vectors couldn't distinguish concurrent client writes through one server, causing lost updates or ever-growing siblings. A dot per sibling plus causal context fixes it.",
    conceptId: 'happens-before'
  },
  {
    id: 'm2-5',
    topic: 'Time & causality',
    difficulty: 2,
    type: 'bug',
    q: 'This vector clock merge is used when receiving a message. What is wrong?',
    options: [
      'Nothing',
      'It takes the minimum instead of the maximum',
      'It should increment every entry',
      'It must sort the keys first'
    ],
    answer: 1,
    explain:
      'Merge must take the entry-wise maximum so the receiver knows about everything the sender knew. Min forgets causal history.',
    code: 'function merge(a: VClock, b: VClock) {\n  const out = { ...a };\n  for (const k in b) out[k] = Math.min(out[k] ?? 0, b[k]);\n  return out;\n}',
    conceptId: 'happens-before'
  },
  {
    id: 'm3-1',
    topic: 'State-based CRDTs',
    difficulty: 1,
    type: 'mcq',
    q: 'Which three properties must a state-based merge have?',
    options: [
      'Idempotent, commutative, associative',
      'Reversible, commutative, total',
      'Monotonic, invertible, associative',
      'Linearizable, durable, isolated'
    ],
    answer: 0,
    explain:
      'A join in a semilattice is idempotent, commutative and associative, which makes duplicates, reordering and regrouping harmless.',
    conceptId: 'join-semilattice'
  },
  {
    id: 'm3-2',
    topic: 'State-based CRDTs',
    difficulty: 2,
    type: 'predict',
    q: 'G-Counter A = {A:5, B:2, C:0}, B = {A:3, B:4, C:1}. What is value(merge(A, B))?',
    options: ['7', '10', '11', '15'],
    answer: 1,
    explain: 'Per-entry max: {A:5, B:4, C:1}, sum 10.',
    conceptId: 'join-semilattice'
  },
  {
    id: 'm3-3',
    topic: 'State-based CRDTs',
    difficulty: 2,
    type: 'bug',
    q: 'This PN-Counter decrement breaks convergence. Why?',
    options: [
      'Decrements must be negative numbers',
      'It decrements P, moving the state down the lattice so max-merge can undo it',
      "It should decrement every replica's entry",
      'Nothing is wrong'
    ],
    answer: 1,
    explain:
      'Decrements must increment the N counter. Lowering an entry of P is not inflationary, and merging with an older state restores the old max.',
    code: 'function dec(c: PNCounter, me: string) {\n  return { ...c, p: { ...c.p, [me]: (c.p[me] ?? 0) - 1 } };\n}',
    conceptId: 'join-semilattice'
  },
  {
    id: 'm3-4',
    topic: 'State-based CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'In a 2P-Set, element x was added and then removed. Can x be added again?',
    options: [
      'Yes, add always wins',
      'No, the tombstone is permanent',
      'Only with a later timestamp',
      'Only on the replica that removed it'
    ],
    answer: 1,
    explain: 'The remove-set only grows, so x stays removed forever. Use an OR-Set if re-adding must work.',
    conceptId: 'join-semilattice'
  },
  {
    id: 'm3-5',
    topic: 'State-based CRDTs',
    difficulty: 3,
    type: 'predict',
    q: 'OR-Set: "x" has tags {A:1}. Alice removes x. Concurrently Bob adds x (tag B:2) and then removes x after seeing only his own state {A:1, B:2}. After full merge, is x present?',
    options: ['Yes', 'No', 'Depends on timestamps', 'Undefined'],
    answer: 1,
    explain: 'Alice tombstoned A:1. Bob tombstoned A:1 and B:2. Union of tombstones covers every tag, so x is absent.',
    conceptId: 'join-semilattice'
  },
  {
    id: 'm3-6',
    topic: 'State-based CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'Two concurrent writes to an LWW-Register carry equal timestamps. How does the merge stay deterministic?',
    options: ['It keeps both', 'It breaks the tie by replica id', 'It picks randomly', 'It rejects both'],
    answer: 1,
    explain: 'Ordering by (timestamp, replicaId) makes the order total, so every replica picks the same winner.',
    conceptId: 'join-semilattice'
  },
  {
    id: 'm4-1',
    topic: 'Operation-based CRDTs',
    difficulty: 1,
    type: 'mcq',
    q: 'What delivery guarantee do op-based CRDTs typically need?',
    options: [
      'At-most-once, any order',
      'Exactly-once, causal order',
      'At-least-once, FIFO per sender only',
      'Total order broadcast'
    ],
    answer: 1,
    explain:
      'Ops must be applied exactly once and after their causal dependencies. Total order is not needed; concurrent ops commute.',
    conceptId: 'commuting-operations'
  },
  {
    id: 'm4-2',
    topic: 'Operation-based CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'Which pairs of operations must commute in an op-based CRDT?',
    options: ['All pairs', 'Only concurrent pairs', 'Only pairs from the same replica', 'None, if delivery is causal'],
    answer: 1,
    explain:
      'Causally ordered ops are applied in the same order everywhere. Concurrent ops can arrive in either order, so their effects must commute.',
    conceptId: 'commuting-operations'
  },
  {
    id: 'm4-3',
    topic: 'Operation-based CRDTs',
    difficulty: 3,
    type: 'predict',
    q: 'Carol has delivered {A:3, B:1}. She receives an op from A with vector {A:5, B:1}. What happens?',
    options: [
      'Delivered immediately',
      "Buffered until A's 4th op is delivered",
      'Dropped as duplicate',
      'Delivered and A:4 requested'
    ],
    answer: 1,
    explain: 'From A she needs exactly the next op (A:4) first. A:5 waits in the buffer.',
    conceptId: 'commuting-operations'
  },
  {
    id: 'm4-4',
    topic: 'Operation-based CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'What is causal stability used for?',
    options: [
      'Ordering concurrent ops',
      'Knowing when metadata for an op can be garbage-collected',
      'Detecting duplicates',
      'Choosing a leader'
    ],
    answer: 1,
    explain:
      'Once every replica has delivered an op, nothing can be concurrent with it, so tags or tombstones for it can be discarded.',
    conceptId: 'commuting-operations'
  },
  {
    id: 'm5-1',
    topic: 'Sequence CRDTs',
    difficulty: 1,
    type: 'mcq',
    q: 'Why do sequence CRDTs give each character a unique id?',
    options: [
      'To support undo',
      'So ops refer to stable identities instead of shifting indexes',
      'For encryption',
      'To sort by time'
    ],
    answer: 1,
    explain: 'Indexes change under concurrent edits; ids never do.',
    conceptId: 'unique-position-ids'
  },
  {
    id: 'm5-2',
    topic: 'Sequence CRDTs',
    difficulty: 2,
    type: 'predict',
    q: 'RGA document "H"(1A). Alice inserts "x"(2A) after 1A; Bob concurrently inserts "y"(2B) after 1A; Carol concurrently inserts "z"(2C) after 1A. Final text?',
    options: ['Hxyz', 'Hzyx', 'Hyxz', 'Hzxy'],
    answer: 1,
    explain: 'After the anchor, greater ids come first: 2C > 2B > 2A, so "Hzyx".',
    conceptId: 'unique-position-ids'
  },
  {
    id: 'm5-3',
    topic: 'Sequence CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'Which algorithm is known for interleaving concurrent forward-typed words?',
    options: ['RGA', 'YATA', 'Logoot/LSEQ', 'Fugue'],
    answer: 2,
    explain:
      'Dense position ids allocated in the same interval scatter characters from both users. Fugue was designed to avoid interleaving entirely.',
    conceptId: 'unique-position-ids'
  },
  {
    id: 'm5-4',
    topic: 'Sequence CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'What two anchors does a Yjs item record?',
    options: ['Parent and child', 'origin and rightOrigin', 'Previous and next timestamp', 'Start and end index'],
    answer: 1,
    explain: 'YATA items remember the left and right neighbors at insertion time and integrate between them.',
    conceptId: 'unique-position-ids'
  },
  {
    id: 'm5-5',
    topic: 'Sequence CRDTs',
    difficulty: 3,
    type: 'bug',
    q: 'This RGA integrate places concurrent inserts inconsistently across replicas. What is the bug?',
    options: [
      'It should skip elements with smaller ids, not greater',
      'It compares ids without the replica tiebreak, so equal counters order differently depending on arrival',
      'It must insert at the end',
      'Deleted elements should be skipped first'
    ],
    answer: 1,
    explain:
      'Two inserts with the same counter from different replicas are neither greater than the other under counter-only comparison, so the result depends on which arrived first. A total order needs the replica id tiebreak.',
    code: 'const greater = (a: Id, b: Id) => a.c > b.c; // no replica tiebreak\nwhile (i < els.length && greater(els[i].id, op.id)) i++;',
    conceptId: 'unique-position-ids'
  },
  {
    id: 'm6-1',
    topic: 'Document CRDTs',
    difficulty: 1,
    type: 'mcq',
    q: 'In Yjs, what is a state vector?',
    options: [
      'A snapshot of the document',
      'A map from client id to the next expected clock',
      'A list of deleted items',
      'The undo stack'
    ],
    answer: 1,
    explain: 'It summarizes everything a doc has seen, so a peer can compute exactly what to send.',
    conceptId: 'nested-document-merge'
  },
  {
    id: 'm6-2',
    topic: 'Document CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: 'How does Automerge represent concurrent histories?',
    options: [
      'A linear log with timestamps',
      'A DAG of changes linked by dependency hashes',
      'A vector clock per character',
      'Server revision numbers'
    ],
    answer: 1,
    explain: 'Each change lists the hashes it depends on, like Git commits. Concurrency shows up as multiple heads.',
    conceptId: 'nested-document-merge'
  },
  {
    id: 'm6-3',
    topic: 'Document CRDTs',
    difficulty: 2,
    type: 'mcq',
    q: "Why does Automerge's columnar encoding compress well?",
    options: [
      'It uses gzip on JSON',
      'Values in each column (actor, counter, object) form long runs and small deltas',
      'It drops history',
      'It stores only the latest state'
    ],
    answer: 1,
    explain:
      'Typing produces sequences with the same actor and object and counters increasing by one, which run-length and delta encoding shrink dramatically.',
    conceptId: 'nested-document-merge'
  },
  {
    id: 'm6-4',
    topic: 'Document CRDTs',
    difficulty: 3,
    type: 'mcq',
    q: "What is Eg-walker's key idea?",
    options: [
      'Store character ids forever',
      'Store the event graph of original ops; build CRDT state only temporarily to merge concurrent branches',
      'Use a central server to order ops',
      'Use LWW for text'
    ],
    answer: 1,
    explain: 'Steady-state cost resembles a plain text buffer; CRDT machinery is used only during merges.',
    conceptId: 'nested-document-merge'
  },
  {
    id: 'm7-1',
    topic: 'Local-first architecture',
    difficulty: 1,
    type: 'mcq',
    q: "In a local-first app, what is the source of truth for a user's document?",
    options: ['The cloud database', 'The local copy on their device', 'Whichever replica wrote last', 'The CDN'],
    answer: 1,
    explain: 'Local storage is authoritative for the user; servers relay and back up.',
    conceptId: 'local-first-ideals'
  },
  {
    id: 'm7-2',
    topic: 'Local-first architecture',
    difficulty: 2,
    type: 'mcq',
    q: 'Where should cursor positions and "is typing" indicators live?',
    options: [
      'In the CRDT document',
      'In an ephemeral presence channel such as Yjs awareness',
      'In local storage only',
      'In the server database'
    ],
    answer: 1,
    explain: 'Presence changes constantly and has no long-term value; storing it in the document bloats history.',
    conceptId: 'local-first-ideals'
  },
  {
    id: 'm7-3',
    topic: 'Local-first architecture',
    difficulty: 3,
    type: 'mcq',
    q: 'Why is per-document access control the common model for CRDT sync servers?',
    options: [
      'CRDTs forbid finer control',
      'Updates are low-level and already final on clients, so finer validation is hard; whole-document read/write checks are a clean enforcement point',
      'It is faster',
      'Browsers require it'
    ],
    answer: 1,
    explain:
      'Validating semantic intent inside opaque updates is difficult and rejecting them leaves clients diverged. Splitting data by permission boundary is simpler and robust.',
    conceptId: 'local-first-ideals'
  },
  {
    id: 'm8-1',
    topic: 'Patterns & pitfalls',
    difficulty: 2,
    type: 'mcq',
    q: 'Which invariant is I-confluent?',
    options: [
      'Balance ≥ 0 with withdrawals',
      'Unique usernames chosen by users',
      'Monotonically increasing counter ≥ 0 with increments only',
      'At most 3 admins'
    ],
    answer: 2,
    explain:
      'Merging two states that only grew from a non-negative value stays non-negative. The others can be violated by two individually valid concurrent operations.',
    conceptId: 'intent-preservation'
  },
  {
    id: 'm8-2',
    topic: 'Patterns & pitfalls',
    difficulty: 2,
    type: 'mcq',
    q: 'A bounded counter keeps stock ≥ 0 by…',
    options: [
      'Using LWW on the stock value',
      'Splitting rights among replicas; each spends only its own rights',
      'Rejecting all offline writes',
      'Taking the minimum on merge'
    ],
    answer: 1,
    explain:
      'Each replica can only decrement within its rights, so the total can never go negative; transferring rights is the only coordination.',
    conceptId: 'intent-preservation'
  },
  {
    id: 'm8-3',
    topic: 'Patterns & pitfalls',
    difficulty: 1,
    type: 'mcq',
    q: 'Why does OT usually need a central server?',
    options: [
      'Transformations need a single agreed order of ops to be practical and correct',
      'OT cannot run in browsers',
      'OT uses vector clocks',
      'Servers make ops commute'
    ],
    answer: 0,
    explain:
      'Decentralized OT has to satisfy strong transformation properties that many published algorithms got wrong. A server that orders ops sidesteps that.',
    conceptId: 'intent-preservation'
  },
  {
    id: 'boss-1',
    topic: 'Boss level',
    difficulty: 3,
    type: 'mcq',
    q: 'A shared kanban board stores cards in an RGA list and implements drag as delete + insert. Users report duplicated cards. What is the best fix?',
    options: [
      'Switch the list to LWW',
      'Use a move operation: one element per card with an LWW position register, so concurrent moves pick one destination',
      'Deduplicate cards by title on the server',
      'Disable offline mode'
    ],
    answer: 1,
    explain:
      'Concurrent delete+insert pairs each insert a new copy. A real move keeps one identity and resolves concurrent moves to a single position.',
    boss: true,
    conceptId: 'intent-preservation'
  },
  {
    id: 'boss-2',
    topic: 'Boss level',
    difficulty: 3,
    type: 'mcq',
    q: 'An event ticketing app must never oversell, but box offices lose connectivity for hours. Which design keeps selling offline without overselling?',
    options: [
      'PN-Counter of remaining seats',
      'OR-Set of sold seat numbers',
      'Pre-allocate seat blocks (escrow) to each box office; sell locally within the block',
      'LWW on remaining seats'
    ],
    answer: 2,
    explain:
      'Overselling is not I-confluent. Escrow makes the invariant local: each office can only sell seats it holds.',
    boss: true,
    conceptId: 'intent-preservation'
  },
  {
    id: 'boss-3',
    topic: 'Boss level',
    difficulty: 3,
    type: 'mcq',
    q: 'Your Yjs app copies a saved Y.Doc (including its clientID) to a second tab to speed up loading. Edits from the two tabs start corrupting the document. Why?',
    options: [
      'IndexedDB is not shared across tabs',
      'Both tabs issue items under the same (clientID, clock) ids for different content',
      'Awareness timed out',
      'State vectors are too large'
    ],
    answer: 1,
    explain: 'Item ids must be unique. Each session needs its own clientID; let Yjs generate one per doc instance.',
    boss: true,
    conceptId: 'intent-preservation'
  },
  {
    id: 'boss-4',
    topic: 'Boss level',
    difficulty: 3,
    type: 'mcq',
    q: "A note-taking app uses LWW with Date.now() timestamps per note. One user's laptop clock is set a year ahead; their edits always win and others' changes vanish. Which change fixes this without coordination?",
    options: [
      'Use HLC timestamps and bound accepted skew at the relay',
      'Use a vector clock per note and keep siblings (MV-Register) or merge text with a sequence CRDT',
      'Both A and B address different parts of the problem',
      'Switch to a PN-Counter'
    ],
    answer: 2,
    explain:
      'HLCs stop future-clock domination for fields where LWW is acceptable; for note bodies, LWW is the wrong type entirely and a text CRDT (or MV-Register) preserves both edits.',
    boss: true,
    conceptId: 'intent-preservation'
  },
  {
    id: 'boss-5',
    topic: 'Boss level',
    difficulty: 3,
    type: 'mcq',
    q: 'An op-based OR-Set runs over a transport that guarantees at-least-once, FIFO-per-sender delivery. Elements occasionally reappear after being removed. Which missing guarantee explains it?',
    options: [
      'Exactly-once',
      'Causal delivery across senders: a remove from Bob can arrive before the add from Alice it observed',
      'Total order',
      'Encryption'
    ],
    answer: 1,
    explain:
      "FIFO per sender doesn't order Alice's add before Bob's remove that depends on it. The remove finds no tags, then the late add inserts the element. Duplicates are a separate problem handled by unique tags.",
    boss: true,
    conceptId: 'intent-preservation'
  },
  {
    id: 'boss-6',
    topic: 'Boss level',
    difficulty: 3,
    type: 'mcq',
    q: 'A product needs offline-capable collaborative docs, per-workspace billing limits, and admin-only settings. Which architecture fits?',
    options: [
      'Everything in one Automerge document per workspace',
      'Server-authoritative backend for billing, membership and settings; one CRDT document per page for content, with access checked per document at the sync server',
      'OT for everything',
      'Peer-to-peer only with E2E encryption'
    ],
    answer: 1,
    explain:
      'Billing limits and admin-only settings need validation; page content benefits from CRDT merges and offline editing. Splitting by document gives clean permission boundaries.',
    boss: true,
    conceptId: 'intent-preservation'
  }
];
