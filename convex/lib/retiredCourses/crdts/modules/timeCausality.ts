import type { ModulePack } from '../../../courseSchema';

export const timeCausalityModule: ModulePack = {
  id: 'time-causality',
  n: 2,
  title: 'Time & causality',
  kicker: 'Lamport clocks, vector clocks, version vectors, HLCs',
  minutes: 35,
  summary:
    'Wall clocks cannot tell you which update came first. Logical clocks can: they capture "happened before" exactly, and let a replica tell a later update apart from a concurrent one.',
  sections: [
    {
      id: 'wall-clocks',
      title: 'Why wall clocks lie',
      blocks: [
        {
          type: 'p',
          text: 'The tempting way to order updates is to stamp each with `Date.now()` and keep the newest. It fails in three ways:'
        },
        {
          type: 'list',
          items: [
            "**Skew**: two machines' clocks disagree. NTP (the Network Time Protocol) typically keeps them within a few milliseconds on a good network, but phones and laptops can be off by seconds or minutes, and a user can set their clock to anything.",
            '**Jumps**: NTP corrections and leap-second smearing can move a clock backwards, so a later event on the same machine can get an earlier timestamp.',
            '**No notion of concurrency**: even perfect clocks only give a total order. They cannot tell "B saw A and then wrote" apart from "A and B wrote at nearly the same moment without seeing each other". Those two cases need different merges.'
          ]
        },
        {
          type: 'callout',
          kind: 'warn',
          title: 'A clock skew bug in one line',
          text: "Bob's phone is 3 minutes slow. He fixes a typo Alice made a minute earlier. With timestamp LWW, Alice's older version wins because her clock reads later, and Bob's fix vanishes. Nothing errors; the data is just wrong."
        }
      ]
    },
    {
      id: 'happens-before',
      title: 'Happens-before',
      blocks: [
        {
          type: 'p',
          text: 'Leslie Lamport\'s 1978 paper "Time, Clocks, and the Ordering of Events in a Distributed System" defines causality without clocks. Event *a* **happens before** event *b* (written a → b) if:'
        },
        {
          type: 'list',
          ordered: true,
          items: [
            '*a* and *b* are on the same process and *a* comes first, or',
            '*a* is sending a message and *b* is receiving that message, or',
            'there is some *c* with a → c and c → b (transitivity).'
          ]
        },
        {
          type: 'p',
          text: 'If neither a → b nor b → a, the events are **concurrent** (a ∥ b). Concurrent does not mean "at the same time"; it means neither could have known about the other. Two edits made a week apart on disconnected laptops are concurrent.'
        },
        {
          type: 'callout',
          kind: 'insight',
          title: 'Causality is the information CRDTs need',
          text: 'If an update b happened after a, b was made with knowledge of a, so b should win or build on a. If they are concurrent, neither knew about the other, and the data type must combine them by a rule. Every CRDT design is a way of tracking, or making unnecessary, the distinction between "after" and "concurrent".'
        }
      ]
    },
    {
      id: 'lamport',
      title: 'Lamport clocks',
      blocks: [
        {
          type: 'p',
          text: 'A **Lamport clock** is one integer per process. Rules: increment before each local event; attach the value to every message; on receive, set the clock to `max(local, received) + 1`.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'lamport.ts',
          code: "export class LamportClock {\n  private time = 0;\n\n  /** Call for a local event or before sending. Returns the event's timestamp. */\n  tick(): number {\n    this.time += 1;\n    return this.time;\n  }\n\n  /** Call when a message stamped with `remote` arrives. */\n  receive(remote: number): number {\n    this.time = Math.max(this.time, remote) + 1;\n    return this.time;\n  }\n}\n\n// Total order for ties: compare (time, replicaId).\nexport type Stamp = { time: number; replica: string };\nexport const compareStamps = (left: Stamp, right: Stamp) =>\n  left.time - right.time || (left.replica < right.replica ? -1 : left.replica > right.replica ? 1 : 0);"
        },
        {
          type: 'p',
          text: 'The guarantee goes one way: if a → b then L(a) < L(b). The converse is false: L(a) < L(b) does not mean a → b. A Lamport timestamp cannot detect concurrency. What it gives you is a cheap total order consistent with causality, which is exactly what LWW registers and many sequence CRDTs (module 5) use to break ties deterministically.'
        },
        {
          type: 'flow',
          title: 'Lamport timestamps across three replicas',
          nodes: [
            {
              id: 'a1',
              label: 'A: write',
              sub: 'L = 1',
              col: 0,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'a2',
              label: 'A: send',
              sub: 'L = 2',
              col: 1,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'b1',
              label: 'B: write',
              sub: 'L = 1',
              col: 0,
              row: 1,
              tone: 'purple'
            },
            {
              id: 'b2',
              label: 'B: receive',
              sub: 'max(1,2)+1 = 3',
              col: 2,
              row: 1,
              tone: 'purple'
            },
            {
              id: 'b3',
              label: 'B: send',
              sub: 'L = 4',
              col: 3,
              row: 1,
              tone: 'purple'
            },
            {
              id: 'c1',
              label: 'C: write',
              sub: 'L = 1',
              col: 2,
              row: 2,
              tone: 'red'
            },
            {
              id: 'c2',
              label: 'C: receive',
              sub: 'max(1,4)+1 = 5',
              col: 4,
              row: 2,
              tone: 'red'
            }
          ],
          edges: [
            {
              id: 'ab',
              from: 'a2',
              to: 'b2',
              label: 'msg L=2'
            },
            {
              id: 'bc',
              from: 'b3',
              to: 'c2',
              label: 'msg L=4'
            },
            {
              id: 'aa',
              from: 'a1',
              to: 'a2'
            },
            {
              id: 'bb',
              from: 'b1',
              to: 'b2'
            },
            {
              id: 'bb2',
              from: 'b2',
              to: 'b3'
            },
            {
              id: 'cc',
              from: 'c1',
              to: 'c2'
            }
          ],
          steps: [
            {
              title: 'Local events tick',
              text: 'Each replica starts at 0 and increments before every event. A, B and C each make a first write stamped 1. Equal numbers say nothing about order between replicas.',
              nodes: ['a1', 'b1', 'c1']
            },
            {
              title: 'Send carries the clock',
              text: 'A ticks to 2 and sends a message stamped 2 to B.',
              nodes: ['a2'],
              edges: ['aa', 'ab']
            },
            {
              title: 'Receive jumps forward',
              text: "B's clock is 1. On receiving 2 it sets max(1, 2) + 1 = 3. Now anything B does next is stamped higher than A's send, preserving a → b ⇒ L(a) < L(b).",
              nodes: ['b2'],
              edges: ['bb', 'ab']
            },
            {
              title: 'Causality propagates transitively',
              text: "B sends at 4. C, at 1, receives and jumps to 5. A's write (1) → A's send (2) → B's receive (3) → B's send (4) → C's receive (5): every step increases.",
              nodes: ['b3', 'c2'],
              edges: ['bb2', 'bc', 'cc']
            },
            {
              title: 'The blind spot',
              text: "C's first write (L=1) and A's send (L=2) are concurrent, yet 1 < 2. Looking only at the numbers you would wrongly conclude C's write came first. Lamport clocks order; they do not detect concurrency.",
              nodes: ['c1', 'a2']
            }
          ]
        }
      ]
    },
    {
      id: 'vector',
      title: 'Vector clocks',
      blocks: [
        {
          type: 'p',
          text: 'A **vector clock** keeps one counter per replica: a map from replica id to the number of events seen from that replica. Rules: on a local event increment your own entry; send the whole vector; on receive take the entry-wise max, then increment your own entry.'
        },
        {
          type: 'p',
          text: 'Comparison is entry-wise. V ≤ W if every entry of V is ≤ the matching entry of W. Then a → b exactly when V(a) ≤ V(b) and V(a) ≠ V(b). If neither V ≤ W nor W ≤ V, the events are concurrent. Unlike Lamport clocks, vector clocks characterize causality **exactly**.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'vector-clock.ts',
          code: "export type VectorClock = Record<string, number>;\n\nexport function tick(clock: VectorClock, me: string): VectorClock {\n  return { ...clock, [me]: (clock[me] ?? 0) + 1 };\n}\n\nexport function merge(left: VectorClock, right: VectorClock): VectorClock {\n  const merged: VectorClock = { ...left };\n  for (const [replica, count] of Object.entries(right)) merged[replica] = Math.max(merged[replica] ?? 0, count);\n  return merged;\n}\n\nexport type Order = 'before' | 'after' | 'equal' | 'concurrent';\n\nexport function compare(left: VectorClock, right: VectorClock): Order {\n  let isLeftBehind = false;\n  let isRightBehind = false;\n  for (const replica of new Set([...Object.keys(left), ...Object.keys(right)])) {\n    const leftCount = left[replica] ?? 0;\n    const rightCount = right[replica] ?? 0;\n    if (leftCount < rightCount) isLeftBehind = true;\n    if (rightCount < leftCount) isRightBehind = true;\n  }\n  if (isLeftBehind && isRightBehind) return 'concurrent';\n  if (isLeftBehind) return 'before';\n  if (isRightBehind) return 'after';\n  return 'equal';\n}\n\n// Example from the diagram below:\ncompare({ A: 2 }, { A: 2, B: 2 });       // 'before'\ncompare({ A: 1, C: 2 }, { A: 2, B: 2 }); // 'concurrent'"
        },
        {
          type: 'flow',
          title: 'Detecting concurrency with vector clocks',
          nodes: [
            {
              id: 'a1',
              label: 'A: edit',
              sub: '{A:1}',
              col: 0,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'a2',
              label: 'A: edit',
              sub: '{A:2}',
              col: 1,
              row: 0,
              tone: 'yellow'
            },
            {
              id: 'b1',
              label: 'B: receive',
              sub: '{A:2, B:1}',
              col: 2,
              row: 1,
              tone: 'purple'
            },
            {
              id: 'b2',
              label: 'B: edit',
              sub: '{A:2, B:2}',
              col: 3,
              row: 1,
              tone: 'purple'
            },
            {
              id: 'c0',
              label: 'C: edit',
              sub: '{A:1, C:2}',
              col: 1,
              row: 2,
              tone: 'red'
            },
            {
              id: 'cmp',
              label: 'Compare',
              sub: 'C edit vs B edit',
              col: 4,
              row: 2,
              tone: 'plain'
            }
          ],
          edges: [
            {
              id: 'aa',
              from: 'a1',
              to: 'a2'
            },
            {
              id: 'ab',
              from: 'a2',
              to: 'b1',
              label: 'sync'
            },
            {
              id: 'ac',
              from: 'a1',
              to: 'c0',
              label: 'sync'
            },
            {
              id: 'bb',
              from: 'b1',
              to: 'b2'
            },
            {
              id: 'bx',
              from: 'b2',
              to: 'cmp'
            },
            {
              id: 'cx',
              from: 'c0',
              to: 'cmp'
            }
          ],
          steps: [
            {
              title: 'A makes two edits',
              text: 'A increments its own entry for each edit: {A:1}, then {A:2}.',
              nodes: ['a1', 'a2'],
              edges: ['aa']
            },
            {
              title: 'C learns of the first edit only',
              text: 'C syncs early and receives {A:1}. Merging and ticking for the receive gives {A:1, C:1}; C then edits, ticking again: {A:1, C:2}.',
              nodes: ['c0'],
              edges: ['ac']
            },
            {
              title: 'B learns of both edits',
              text: 'B receives {A:2}. Merge gives {A:2}; B ticks for the receive event: {A:2, B:1}. Then B edits: {A:2, B:2}.',
              nodes: ['b1', 'b2'],
              edges: ['ab', 'bb']
            },
            {
              title: "Compare B's edit with A's",
              text: "{A:2} ≤ {A:2, B:2} entry by entry and they differ, so A's second edit happened before B's edit. B's edit may safely override it.",
              nodes: ['a2', 'b2']
            },
            {
              title: "Compare C's edit with B's",
              text: 'C has A=1 < 2 and B=0 < 2, but C=2 > 0. Neither vector dominates: the edits are concurrent. A register must now keep both values or apply a tie rule.',
              nodes: ['cmp', 'c0', 'b2'],
              edges: ['bx', 'cx']
            },
            {
              title: 'The cost',
              text: 'A vector has one entry per replica that ever wrote. With thousands of devices, metadata grows. Real systems compress, prune retired replicas, or switch to techniques that avoid full vectors per value.',
              nodes: ['cmp']
            }
          ]
        }
      ]
    },
    {
      id: 'version-vectors',
      title: 'Version vectors and dotted version vectors',
      blocks: [
        {
          type: 'p',
          text: 'A **version vector** looks like a vector clock but tracks a different thing: which *updates to a data item* a replica has incorporated, not every event in the system. It is incremented only on writes, not on sends and receives. Version vectors are what Dynamo-style stores attach to each value to detect conflicting versions, and what sync protocols exchange to ask "what are you missing?".'
        },
        {
          type: 'p',
          text: 'Version vectors have a subtle failure when many clients write through a few servers. If the vector is keyed by server, two clients writing through the same server with stale reads get vectors that wrongly look causally ordered, and an update can be lost. If it is keyed by client, the vector grows without bound. Riak hit this as **sibling explosion**: values accumulating many false siblings.'
        },
        {
          type: 'p',
          text: '**Dotted version vectors** (Preguiça, Baquero, Almeida and others, 2010–2012; adopted in Riak 2.0) fix it by tagging each stored value with a single **dot**, the (server, counter) pair of the write that created it, alongside the causal context the writer had seen. A new write removes exactly the siblings whose dots its context covers and keeps the rest. Siblings are then concurrent by construction, never by accident.'
        },
        {
          type: 'callout',
          kind: 'deep',
          title: 'Dots are everywhere',
          text: 'The idea of naming each write by a unique dot (replica, counter) and tracking a causal context as "all dots I have seen" reappears in the optimized OR-Set (module 3), delta-state CRDTs, and in Yjs, where every item\'s id is (clientID, clock) and a state vector is the compressed causal context.'
        },
        {
          type: 'compare',
          caption: 'Causality tools',
          head: ['Tool', 'Size', 'Detects concurrency?', 'Used for'],
          rows: [
            ['Lamport clock', '1 integer', 'No', 'Total order for tie-breaking (LWW registers, text algorithms)'],
            [
              'Vector clock',
              'One entry per process',
              'Yes, for events',
              'Debugging, delivering messages in causal order'
            ],
            [
              'Version vector',
              'One entry per writing replica',
              'Yes, for versions of data',
              'Dynamo-style stores, sync "what am I missing"'
            ],
            [
              'Dotted version vector',
              'Vector + one dot per sibling',
              'Yes, without false siblings',
              'Riak 2.0+, causal-context CRDTs'
            ],
            [
              'Hybrid clock (end of this module)',
              '64 bits (physical + logical)',
              'No (like Lamport)',
              'Human-meaningful, causally consistent timestamps'
            ]
          ]
        }
      ]
    },
    {
      id: 'hlc',
      title: 'Hybrid logical clocks',
      blocks: [
        {
          type: 'p',
          text: 'A [[hlc|hybrid logical clock]] (Kulkarni, Demirbas and others, 2014) keeps a pair (wall, counter): *wall* tracks the largest physical time seen, *counter* is a logical counter for events that share the same *wall* value. HLC timestamps stay within the clock skew bound of real time, so they are readable and sortable like wall-clock times, yet they never go backwards and they respect causality like Lamport clocks.'
        },
        {
          type: 'code',
          lang: 'ts',
          title: 'hlc.ts',
          code: 'export type HybridClock = { wall: number; counter: number };\n\nexport function send(local: HybridClock, now: number): HybridClock {\n  const wall = Math.max(local.wall, now);\n  return { wall, counter: wall === local.wall ? local.counter + 1 : 0 };\n}\n\nexport function receive(local: HybridClock, message: HybridClock, now: number): HybridClock {\n  const wall = Math.max(local.wall, message.wall, now);\n  let counter: number;\n  if (wall === local.wall && wall === message.wall) counter = Math.max(local.counter, message.counter) + 1;\n  else if (wall === local.wall) counter = local.counter + 1;\n  else if (wall === message.wall) counter = message.counter + 1;\n  else counter = 0;\n  return { wall, counter };\n}\n\nexport const compareHybrid = (left: HybridClock, right: HybridClock) =>\n  left.wall - right.wall || left.counter - right.counter;\n\n// A replica whose clock runs slow still produces later stamps after receiving:\nlet mine: HybridClock = { wall: 1000, counter: 0 };\nmine = receive(mine, { wall: 5000, counter: 3 }, /* now */ 1200); // { wall: 5000, counter: 4 }'
        },
        {
          type: 'p',
          text: 'HLCs are used by CockroachDB and MongoDB for transaction timestamps, and by local-first systems that want LWW with timestamps humans can read. They still only give a total order, so they replace Lamport clocks, not vector clocks.'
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
              term: 'a → b',
              def: 'Happens-before: a could have influenced b (same process order, or a message path).'
            },
            {
              term: 'a ∥ b',
              def: 'Concurrent: neither happened before the other.'
            },
            {
              term: 'Lamport clock',
              def: 'Integer clock with a → b ⇒ L(a) < L(b). Gives a total order, cannot detect concurrency.'
            },
            {
              term: 'Vector clock',
              def: 'Per-process counters compared entry-wise; exactly characterizes happens-before.'
            },
            {
              term: 'Dot',
              def: 'A unique write identifier (replica, counter).'
            },
            {
              term: 'Causal context',
              def: 'The set of dots a replica has seen, often compressed into a version vector.'
            },
            {
              term: 'HLC',
              def: 'Lamport clock that tracks physical time; causal and human-readable.'
            }
          ]
        },
        {
          type: 'h3',
          text: 'Next'
        },
        {
          type: 'p',
          text: 'With causality in hand, module 3 builds the first family of CRDTs: state-based types whose merge is a mathematical join.'
        }
      ]
    },
    {
      id: 'check-yourself',
      title: 'Check yourself',
      blocks: [
        {
          type: 'check',
          q: 'Alice writes x=1 at 09:00 on her laptop, offline. Bob writes x=2 at 17:00 on his phone, also offline and without ever having synced with Alice. How are these writes related?',
          options: [
            "Alice's write happened before Bob's",
            "Bob's write happened before Alice's",
            'They are concurrent',
            'It depends on clock skew'
          ],
          answer: 2,
          explain:
            'No message path connects them, so neither happened before the other. Eight hours of wall-clock difference is irrelevant to causality.',
          conceptId: 'happens-before'
        },
        {
          type: 'check',
          q: 'Event X has vector {A:3, B:1}. Event Y has vector {A:2, B:4}. What is their relationship?',
          options: ['X happened before Y', 'Y happened before X', 'Concurrent', 'Equal'],
          answer: 2,
          explain: 'X has more of A (3 > 2), Y has more of B (4 > 1). Neither dominates, so they are concurrent.',
          conceptId: 'logical-clock'
        },
        {
          type: 'check',
          q: 'Why do some CRDT libraries use HLCs instead of plain Lamport clocks for LWW fields?',
          options: [
            'HLCs detect concurrent writes',
            'HLC timestamps stay close to real time, so "last" roughly matches what users saw, while still respecting causality',
            'HLCs need no per-replica state',
            'HLCs remove the need for replica ids in tie-breaks'
          ],
          answer: 1,
          explain:
            'An HLC behaves like a Lamport clock (causal, monotonic) but tracks physical time, so a value edited "later" in the real world usually wins. Ties still need a replica id, and concurrency still isn\'t detected.',
          conceptId: 'vector-clock'
        },
        {
          type: 'check',
          q: 'A sequence CRDT needs to order two concurrent inserts at the same position identically on every replica. What is the minimum it needs?',
          options: [
            'A vector clock per insert',
            'A deterministic tiebreak such as (Lamport time, replica id)',
            'Synchronized wall clocks',
            'A central server'
          ],
          answer: 1,
          explain:
            'Concurrent inserts just need *some* order that every replica computes the same way. A Lamport timestamp plus replica id is unique and deterministic, which is what the text algorithms in module 5 use.',
          conceptId: 'vector-clock'
        }
      ]
    }
  ],
  schemaVersion: 2,
  conceptIds: ['happens-before', 'logical-clock', 'vector-clock'],
  glossary: [
    {
      id: 'hlc',
      term: 'HLC (hybrid logical clock)',
      definition:
        'A timestamp that combines the largest physical time seen with a counter, so it stays close to real time and never goes backwards.'
    }
  ]
};
