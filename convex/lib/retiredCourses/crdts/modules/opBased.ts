import type { ModulePack } from '../../../courseSchema';

export const opBasedModule: ModulePack = {
  id: 'op-based',
  n: 4,
  title: 'Operation-based CRDTs',
  kicker: 'Commuting operations over causal broadcast',
  minutes: 30,
  summary:
    'Instead of shipping state, replicas broadcast the operations they performed. Messages get small, but the network layer must now deliver every operation exactly once and in causal order.',
  sections: [
    {
      id: 'idea',
      title: 'Ship the operation, not the state',
      blocks: [
        {
          type: 'p',
          text: 'An **operation-based CRDT** (commutative replicated data type, CmRDT) splits each update into two phases:'
        },
        {
          type: 'list',
          items: [
            '**Prepare** (also called generator or source): runs only on the replica where the user acted. It reads local state and produces an operation message, capturing whatever context is needed (for example the tags being removed).',
            '**Effect** (downstream): runs on every replica, including the origin, when the operation is delivered. It mutates local state.'
          ]
        },
        {
          type: 'p',
          text: "Convergence requires that **effects of concurrent operations commute**: applying op1 then op2 gives the same state as op2 then op1. Operations that are causally ordered don't need to commute, because the delivery layer guarantees they are applied in order everywhere."
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'The contract moved',
          text: 'State-based CRDTs demand a lot from the data type (a lattice) and almost nothing from the network. Op-based CRDTs demand less from the data type (only concurrent ops must commute) and more from the network: **reliable causal broadcast**, meaning every op is delivered to every replica exactly once, and never before an op it causally depends on.'
        }
      ]
    },
    {
      id: 'counter',
      title: 'An op-based counter',
      blocks: [
        {
          type: 'p',
          text: 'The op-based counter is tiny: the operation is "add n", and addition commutes. No per-replica map is needed, because the delivery layer guarantees each increment is applied exactly once.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'op-counter.ts',
          code: 'export type CounterOp = { id: string; delta: number }; // id lets the transport dedupe\n\nexport class OpCounter {\n  value = 0;\n  private applied = new Set<string>();\n\n  /** Prepare phase: runs only at the origin. */\n  prepare(delta: number, id: string): CounterOp {\n    return { id, delta };\n  }\n\n  /** Effect phase: runs everywhere, including the origin. */\n  apply(op: CounterOp) {\n    if (this.applied.has(op.id)) return; // exactly-once, enforced here for safety\n    this.applied.add(op.id);\n    this.value += op.delta;\n  }\n}',
          note: 'Without the dedupe set, a retransmitted op would be counted twice. Real systems keep dedupe cheap with version vectors: "I have applied every op from replica A up to counter 41".'
        }
      ]
    },
    {
      id: 'causal-broadcast',
      title: 'Causal broadcast',
      blocks: [
        {
          type: 'p',
          text: 'Causal broadcast delivers a message only after every message that causally precedes it. A standard implementation attaches a vector clock to every op. A receiver buffers an op from replica j with vector V until it has delivered exactly V[j] − 1 earlier ops from j, and at least V[k] ops from every other replica k.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'causal-broadcast.ts',
          code: "import type { VectorClock } from './vector-clock';\n\nexport type Message<Op> = { from: string; clock: VectorClock; op: Op };\n\nexport class CausalDelivery<Op> {\n  private delivered: VectorClock = {};\n  private buffer: Message<Op>[] = [];\n\n  constructor(private onDeliver: (op: Op) => void) {}\n\n  receive(message: Message<Op>) {\n    if ((this.delivered[message.from] ?? 0) >= message.clock[message.from]) return; // duplicate\n    this.buffer.push(message);\n    this.drain();\n  }\n\n  private ready(message: Message<Op>) {\n    for (const [replica, count] of Object.entries(message.clock)) {\n      const have = this.delivered[replica] ?? 0;\n      if (replica === message.from ? count !== have + 1 : count > have) return false;\n    }\n    return true;\n  }\n\n  private drain() {\n    let progressed = true;\n    while (progressed) {\n      progressed = false;\n      for (const message of this.buffer) {\n        if (!this.ready(message)) continue;\n        this.onDeliver(message.op);\n        this.delivered[message.from] = message.clock[message.from];\n        this.buffer = this.buffer.filter((waiting) => waiting !== message);\n        progressed = true;\n        break;\n      }\n    }\n  }\n}"
        },
        {
          type: 'flow',
          title: 'A remove arrives before the add it depends on',
          nodes: [
            {
              id: 'a',
              label: 'Alice: add x',
              sub: 'vv {A:1}',
              col: 0,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'b',
              label: 'Bob: remove x',
              sub: 'vv {A:1, B:1}',
              col: 1,
              row: 1,
              tone: 'purple'
            },
            {
              id: 'c',
              label: 'Carol receives',
              sub: 'remove first',
              col: 2,
              row: 2,
              tone: 'red'
            },
            {
              id: 'buf',
              label: 'Buffer',
              sub: 'needs A:1',
              col: 3,
              row: 2,
              tone: 'plain'
            },
            {
              id: 'add',
              label: 'Add arrives',
              sub: 'deliver A:1',
              col: 3,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'ok',
              label: 'Deliver remove',
              sub: 'x absent',
              col: 4,
              row: 1,
              tone: 'red'
            }
          ],
          edges: [
            {
              id: 'ab',
              from: 'a',
              to: 'b',
              label: 'Bob sees add'
            },
            {
              id: 'bc',
              from: 'b',
              to: 'c',
              label: 'fast path'
            },
            {
              id: 'cb',
              from: 'c',
              to: 'buf'
            },
            {
              id: 'ac',
              from: 'a',
              to: 'add',
              label: 'slow path'
            },
            {
              id: 'ao',
              from: 'add',
              to: 'ok'
            },
            {
              id: 'bo',
              from: 'buf',
              to: 'ok'
            }
          ],
          steps: [
            {
              title: 'Alice adds x',
              text: "Alice's op has vector {A:1}: it is her first op.",
              nodes: ['a']
            },
            {
              title: 'Bob removes x after seeing the add',
              text: "Bob delivered Alice's add, then removed x. His op carries {A:1, B:1}, which records that it depends on A's first op.",
              nodes: ['b'],
              edges: ['ab']
            },
            {
              title: 'Carol gets the remove first',
              text: "The network delivers Bob's op to Carol before Alice's. Carol has delivered nothing from A, but the op needs A:1.",
              nodes: ['c'],
              edges: ['bc']
            },
            {
              title: 'Buffer instead of applying',
              text: 'Applying now would remove nothing; then the add would arrive and x would appear, contradicting what Bob saw. Causal delivery holds the op in a buffer.',
              nodes: ['buf'],
              edges: ['cb']
            },
            {
              title: 'The dependency arrives',
              text: "Alice's add reaches Carol and is delivered. delivered = {A:1}.",
              nodes: ['add'],
              edges: ['ac']
            },
            {
              title: 'Unblock and deliver',
              text: "Bob's op is now ready (A:1 ≤ delivered, and it is B's next op). Carol removes x, matching Alice and Bob.",
              nodes: ['ok'],
              edges: ['ao', 'bo']
            }
          ]
        }
      ]
    },
    {
      id: 'orset-op',
      title: 'Op-based OR-Set',
      blocks: [
        {
          type: 'p',
          text: 'The op-based OR-Set makes the "observed" part explicit. Prepare for `add(x)` generates a fresh tag. Prepare for `remove(x)` reads the tags currently associated with x at the origin and puts them in the op. Effect for remove deletes exactly those tags.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'op-or-set.ts',
          code: "type Tag = string;\nexport type SetOp<T> = { kind: 'add'; member: T; tag: Tag } | { kind: 'remove'; member: T; tags: Tag[] };\n\nexport class OpORSet<T> {\n  private tags = new Map<T, Set<Tag>>();\n\n  prepareAdd(member: T, tag: Tag): SetOp<T> {\n    return { kind: 'add', member, tag };\n  }\n  prepareRemove(member: T): SetOp<T> {\n    return { kind: 'remove', member, tags: [...(this.tags.get(member) ?? [])] };\n  }\n\n  apply(op: SetOp<T>) {\n    const liveTags = this.tags.get(op.member) ?? new Set<Tag>();\n    if (op.kind === 'add') liveTags.add(op.tag);\n    else for (const removedTag of op.tags) liveTags.delete(removedTag);\n    this.tags.set(op.member, liveTags);\n  }\n\n  has(member: T) {\n    return (this.tags.get(member)?.size ?? 0) > 0;\n  }\n}"
        },
        {
          type: 'p',
          text: "No tombstones are needed: under causal delivery, a remove is always applied after the adds whose tags it names, and a concurrent add's tag is not in the remove's list, so it survives regardless of order. That commutativity of concurrent effects is the whole correctness argument."
        },
        {
          type: 'callout',
          kind: 'rule',
          title: 'How to check an op-based design',
          text: 'List every pair of operation types. For each pair, assume they are concurrent and apply them in both orders. If the resulting states differ for any pair, the design does not converge. Causally ordered pairs are exempt.'
        }
      ]
    },
    {
      id: 'pure',
      title: 'Pure op-based CRDTs and causal stability',
      blocks: [
        {
          type: 'p',
          text: 'In the designs above, prepare does real work (it inspects state to build the op). **Pure op-based CRDTs** (Baquero, Almeida and Shoker, 2014–2017) make prepare trivial: the op is just what the user did ("add x"). Replicas store ops in a partially ordered log (a **PO-Log**) and compute the current value from the log, using the causal relationships between ops to decide outcomes.'
        },
        {
          type: 'p',
          text: 'The log would grow forever, except for **causal stability**: an op is causally stable at a replica once every replica has delivered it, so no future op can be concurrent with it. Stable ops can be folded into a compact state and dropped from the log. This is a general way to garbage-collect CRDT metadata: anything only needed to resolve concurrency becomes unnecessary once concurrency is impossible.'
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'Stability needs everyone',
          text: "Knowing an op is stable requires hearing from every replica. One laptop that stays offline for a month blocks garbage collection for everyone. Production systems either tolerate the growth, expire replicas they haven't heard from (and reject their late ops), or use a server to decide what is safe to compact."
        }
      ]
    },
    {
      id: 'equivalence',
      title: 'State-based vs op-based in practice',
      blocks: [
        {
          type: 'compare',
          caption: 'The two families',
          head: ['', 'State-based (CvRDT)', 'Op-based (CmRDT)'],
          rows: [
            ['Message content', 'Whole state (or a delta)', 'One operation'],
            ['Network needs', 'Eventual delivery only', 'Exactly-once, causal order'],
            ['Data type needs', 'Join-semilattice, inflationary updates', 'Concurrent effects commute'],
            ['Metadata', 'Per-replica entries, tombstones', 'Vector clocks on messages, dedupe state'],
            [
              'Good fit',
              'Gossip between servers, anti-entropy, unreliable links',
              'Collaborative editing with a sync server, append-only logs'
            ]
          ]
        },
        {
          type: 'p',
          text: 'Shapiro et al. showed the two are equivalent in expressive power: each can emulate the other. Real libraries blend them. Yjs and Automerge send operations (or batches of them) for low latency, but their documents also behave like state: you can merge two full documents, and duplicates are ignored because every op has a unique id. That is the delta-state idea arrived at from the other direction.'
        },
        {
          type: 'flow',
          title: 'Hybrid sync: ops when connected, state when catching up',
          nodes: [
            {
              id: 'r1',
              label: 'Replica A',
              sub: 'local edit',
              col: 0,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'op',
              label: 'Op broadcast',
              sub: 'small, immediate',
              col: 2,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'r2',
              label: 'Replica B',
              sub: 'online',
              col: 4,
              row: 0,
              tone: 'purple'
            },
            {
              id: 'r3',
              label: 'Replica C',
              sub: 'back from offline',
              col: 0,
              row: 2,
              tone: 'red'
            },
            {
              id: 'sv',
              label: 'Summary',
              sub: 'version vector',
              col: 2,
              row: 2,
              tone: 'plain'
            },
            {
              id: 'diff',
              label: 'Missing ops',
              sub: 'computed diff',
              col: 4,
              row: 2,
              tone: 'purple'
            }
          ],
          edges: [
            {
              id: 'e1',
              from: 'r1',
              to: 'op'
            },
            {
              id: 'e2',
              from: 'op',
              to: 'r2'
            },
            {
              id: 'e3',
              from: 'r3',
              to: 'sv',
              label: 'what I have'
            },
            {
              id: 'e4',
              from: 'sv',
              to: 'diff'
            },
            {
              id: 'e5',
              from: 'diff',
              to: 'r3',
              label: 'catch up'
            }
          ],
          steps: [
            {
              title: 'Edit locally',
              text: 'A user edit on Replica A is applied locally first and gets a unique id (replica, counter).',
              nodes: ['r1']
            },
            {
              title: 'Broadcast the op',
              text: 'While peers are connected, A sends just that op. It is tiny and arrives in milliseconds.',
              nodes: ['op'],
              edges: ['e1']
            },
            {
              title: 'Apply on receipt',
              text: 'Replica B applies the op. Unique ids make duplicates harmless even if the transport retries.',
              nodes: ['r2'],
              edges: ['e2']
            },
            {
              title: 'A replica returns from offline',
              text: 'Replica C missed hundreds of ops. Replaying them one by one through causal broadcast would work but is slow.',
              nodes: ['r3']
            },
            {
              title: 'Exchange summaries',
              text: 'C sends a version vector: "I have A up to 120, B up to 37". The peer computes exactly which ops C lacks.',
              nodes: ['sv'],
              edges: ['e3', 'e4']
            },
            {
              title: 'Send the difference as one batch',
              text: "The missing ops go over as one encoded batch, already in causal order. C applies them and is current. This is how Yjs sync step 2 and Automerge's sync protocol work (module 7).",
              nodes: ['diff', 'r3'],
              edges: ['e5']
            }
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
              term: 'Prepare / effect',
              def: 'Prepare runs at the origin and builds the op; effect runs everywhere and applies it.'
            },
            {
              term: 'Reliable causal broadcast',
              def: 'Every op delivered exactly once to every replica, after all ops it depends on.'
            },
            {
              term: 'Commutativity of concurrent ops',
              def: 'The convergence condition for op-based CRDTs.'
            },
            {
              term: 'PO-Log',
              def: 'Partially ordered log of ops used by pure op-based CRDTs.'
            },
            {
              term: 'Causal stability',
              def: 'An op every replica has delivered; nothing can be concurrent with it anymore.'
            }
          ]
        },
        {
          type: 'h3',
          text: 'Next'
        },
        {
          type: 'p',
          text: 'Counters and sets are the warm-up. Module 5 tackles the hardest everyday case: two people typing into the same paragraph.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'A network library guarantees at-least-once delivery but no ordering. Which of these is safe to use directly as an op-based CRDT on it?',
          options: [
            'A counter whose op is "add n"',
            'An OR-Set whose remove op lists observed tags',
            'Neither without extra machinery',
            'Both'
          ],
          answer: 2,
          explain:
            'At-least-once means duplicates, so "add n" double-counts without deduplication. The OR-Set remove also needs causal order: a remove arriving before the add it observed would find nothing to remove, and the later add would resurrect the element.',
          conceptId: 'commuting-operations'
        },
        {
          type: 'check',
          q: 'Carol has delivered {A:2, B:0}. A message from B arrives with vector {A:3, B:1}. What does causal delivery do?',
          options: [
            'Deliver it now',
            "Buffer it until A's third op is delivered",
            'Drop it as a duplicate',
            "Deliver it and request A's op afterwards"
          ],
          answer: 1,
          explain: "B's op depends on three ops from A, but Carol has only delivered two. It waits in the buffer.",
          conceptId: 'causal-delivery'
        },
        {
          type: 'check',
          q: 'Why can a replica discard tombstones for operations that are causally stable?',
          options: [
            'Tombstones are only needed for display',
            'No future operation can be concurrent with a stable one, so the information needed to resolve concurrency with it is no longer needed',
            'Stable operations are always deletes',
            'The server has a backup'
          ],
          answer: 1,
          explain:
            'Tombstones and tags exist to decide outcomes between concurrent operations. Once every replica has an op, every future op will causally follow it, so there is nothing left to resolve.',
          conceptId: 'causal-stability'
        },
        {
          type: 'check',
          q: 'Which statement about op-based CRDTs is true?',
          options: [
            'They work over any unreliable network without extra machinery',
            'All operations, even causally ordered ones, must commute',
            'Only concurrent operations need to commute, given causal delivery',
            'They cannot be garbage-collected'
          ],
          answer: 2,
          explain:
            'Causal delivery orders dependent ops for you, so only concurrent effects must commute. They do need reliable exactly-once causal delivery, and can be compacted once ops are causally stable.',
          conceptId: 'causal-stability'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['commuting-operations', 'causal-delivery', 'causal-stability'],
  glossary: []
};
