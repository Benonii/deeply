import { useEffect, useRef, useState } from 'react';
import { CopyButton, buildPrompt } from '../../../engine/kit';

type MessageDocument = { _id: string; _creationTime: number; channel: string; author: string; body: string };
type ReadSet =
  | { kind: 'range'; index: 'by_channel'; channel: string }
  | { kind: 'all'; index: 'by_creation_time' }
  | { kind: 'point'; index: 'by_id'; id: string };
type Sub = { qid: number; client: string; functionName: string; argumentsText: string; read: ReadSet };
type Status = 'idle' | 'checking' | 'invalidated' | 'unaffected';
type Client = { name: string; ts: number; color: string };

const CHANNELS = ['general', 'random', 'dev'];

const initialDocs: MessageDocument[] = [
  { _id: 'm1', _creationTime: 101, channel: 'general', author: 'ada', body: 'hello world' },
  { _id: 'm2', _creationTime: 102, channel: 'random', author: 'linus', body: 'cats > dogs' },
  { _id: 'm3', _creationTime: 103, channel: 'general', author: 'grace', body: 'ship it' },
  { _id: 'm4', _creationTime: 104, channel: 'dev', author: 'ada', body: 'PR is up' }
];

const SUBS: Sub[] = [
  {
    qid: 1,
    client: 'Alice',
    functionName: 'messages:list',
    argumentsText: '{ channel: "general" }',
    read: { kind: 'range', index: 'by_channel', channel: 'general' }
  },
  {
    qid: 2,
    client: 'Bob',
    functionName: 'messages:list',
    argumentsText: '{ channel: "random" }',
    read: { kind: 'range', index: 'by_channel', channel: 'random' }
  },
  {
    qid: 3,
    client: 'Carol',
    functionName: 'messages:count',
    argumentsText: '{}',
    read: { kind: 'all', index: 'by_creation_time' }
  },
  {
    qid: 4,
    client: 'Carol',
    functionName: 'messages:get',
    argumentsText: '{ id: "m2" }',
    read: { kind: 'point', index: 'by_id', id: 'm2' }
  }
];

function readSetLabel(readSet: ReadSet) {
  if (readSet.kind === 'range') return `by_channel ∈ ["${readSet.channel}", *]`;
  if (readSet.kind === 'all') return `by_creation_time ∈ (−∞, +∞)  (whole table)`;
  return `by_id = "${readSet.id}"  (point read)`;
}

function runQuery(subscription: Sub, docs: MessageDocument[]): string {
  if (subscription.functionName === 'messages:count') return `${docs.length}`;
  if (subscription.functionName === 'messages:get') {
    const message = docs.find((x) => x._id === (subscription.read as any).id);
    return message ? `"${message.body}"` : 'null';
  }
  const ch = (subscription.read as any).channel;
  return (
    '[' +
    docs
      .filter((message) => message.channel === ch)
      .map((message) => `"${message.body}"`)
      .join(', ') +
    ']'
  );
}

function overlaps(readSet: ReadSet, before: MessageDocument | null, after: MessageDocument | null): boolean {
  const versions = [before, after].filter(Boolean) as MessageDocument[];
  if (readSet.kind === 'all') return true;
  if (readSet.kind === 'point') return versions.some((version) => version._id === readSet.id);
  return versions.some((version) => version.channel === readSet.channel);
}

type Write = { label: string; before: MessageDocument | null; after: MessageDocument | null };
type LogLine = { ts: number; text: string; tone?: 'y' | 'r' | 'p' | 'm' };

const STAGES = [
  'Mutation runs',
  'Committer assigns ts',
  'Subscription manager checks read sets',
  'Invalidated queries rerun',
  'Transitions pushed'
];

export function SyncSim() {
  const [docs, setDocs] = useState<MessageDocument[]>(initialDocs);
  const [ts, setTs] = useState(1000);
  const [clients, setClients] = useState<Client[]>([
    { name: 'Alice', ts: 1000, color: 'var(--yellow)' },
    { name: 'Bob', ts: 1000, color: 'var(--red)' },
    { name: 'Carol', ts: 1000, color: 'var(--purple)' }
  ]);
  const [queryResults, setResults] = useState<Record<number, string>>(() =>
    Object.fromEntries(SUBS.map((subscription) => [subscription.qid, runQuery(subscription, initialDocs)]))
  );
  const [status, setStatus] = useState<Record<number, Status>>({});
  const [stage, setStage] = useState(-1);
  const [pending, setPending] = useState<Write | null>(null);
  const [log, setLog] = useState<LogLine[]>([
    {
      ts: 1000,
      text: 'All 4 subscriptions initialized at ts 1000. Each client received its first Transition.',
      tone: 'm'
    }
  ]);
  const [channel, setChannel] = useState('general');
  const [target, setTarget] = useState('m1');
  const [newCh, setNewCh] = useState('random');
  const [flash, setFlash] = useState<Record<string, number>>({});
  const nextId = useRef(5);
  const busy = stage >= 0;

  const push = (logLine: LogLine) => setLog((x) => [logLine, ...x].slice(0, 60));

  function start(write: Write) {
    if (busy) return;
    setPending(write);
    setStatus({});
    setStage(0);
  }

  useEffect(() => {
    if (stage < 0 || !pending) return;
    const timer = setTimeout(() => {
      const commitTs = ts + 10;
      if (stage === 0) {
        push({
          ts: commitTs,
          text: `Mutation executed: ${pending.label}. Write set: ${pending.after?._id ?? pending.before?._id} (old key ${pending.before ? `["${pending.before.channel}"]` : '∅'} → new key ${pending.after ? `["${pending.after.channel}"]` : '∅'}).`,
          tone: 'y'
        });
        setStage(1);
      } else if (stage === 1) {
        setTs(commitTs);
        setDocs((currentDocs) => {
          let nextDocs = currentDocs.filter((x) => x._id !== (pending.before?._id ?? pending.after!._id));
          if (pending.after)
            nextDocs = [...nextDocs, pending.after].sort((left, right) => left._creationTime - right._creationTime);
          return nextDocs;
        });
        push({
          ts: commitTs,
          text: `Committer validated (no OCC conflict) and wrote to the transaction log at ts ${commitTs}.`,
          tone: 'y'
        });
        setStatus(Object.fromEntries(SUBS.map((subscription) => [subscription.qid, 'checking'])));
        setStage(2);
      } else if (stage === 2) {
        const st: Record<number, Status> = {};
        SUBS.forEach(
          (subscription) =>
            (st[subscription.qid] = overlaps(subscription.read, pending.before, pending.after)
              ? 'invalidated'
              : 'unaffected')
        );
        setStatus(st);
        const inv = SUBS.filter((subscription) => st[subscription.qid] === 'invalidated');
        push({
          ts: commitTs,
          text: `Subscription manager: write intersects ${inv.length}/${SUBS.length} read sets → ${inv.map((subscription) => `q${subscription.qid}`).join(', ') || 'none'} invalidated.`,
          tone: 'p'
        });
        setStage(3);
      } else if (stage === 3) {
        const next: Record<number, string> = {};
        SUBS.forEach((subscription) => {
          if (status[subscription.qid] === 'invalidated') next[subscription.qid] = runQuery(subscription, docs);
        });
        const changed: Record<string, number> = {};
        Object.entries(next).forEach(([queryId, rerunResult]) => {
          if (queryResults[+queryId] !== rerunResult) changed[queryId] = Date.now();
        });
        setFlash(changed);
        setResults((currentResults) => ({ ...currentResults, ...next }));
        push({
          ts: commitTs,
          text: `Reran invalidated queries at snapshot ts ${commitTs} (fresh read sets recorded). Unaffected queries keep their cached result — no rerun.`,
          tone: 'p'
        });
        setStage(4);
      } else if (stage === 4) {
        const touched = new Set(
          SUBS.filter((subscription) => status[subscription.qid] === 'invalidated').map(
            (subscription) => subscription.client
          )
        );
        setClients((cs) => cs.map((client) => ({ ...client, ts: commitTs })));
        clients.forEach((client) => {
          const qs = SUBS.filter(
            (subscription) => subscription.client === client.name && status[subscription.qid] === 'invalidated'
          );
          if (touched.has(client.name))
            push({
              ts: commitTs,
              text: `→ ${client.name}: Transition { start: ts ${client.ts}, end: ts ${commitTs}, modifications: [${qs.map((subscription) => `QueryUpdated(q${subscription.qid})`).join(', ')}] }`,
              tone: 'r'
            });
          else
            push({
              ts: commitTs,
              text: `→ ${client.name}: no query results changed — nothing to re-render (version may simply advance to ts ${commitTs}).`,
              tone: 'm'
            });
        });
        setStage(-1);
        setPending(null);
      }
    }, 850);
    return () => clearTimeout(timer);
  }, [stage, pending]);

  const targetMessage = docs.find((message) => message._id === target);

  const stateText = () =>
    `Sync simulator state at ts ${ts}.\nTable messages (index by_channel):\n${docs.map((message) => `  ${message._id} channel=${message.channel} body="${message.body}"`).join('\n')}\nSubscriptions:\n${SUBS.map((subscription) => `  q${subscription.qid} ${subscription.client} ${subscription.functionName}(${subscription.argumentsText}) read set: ${readSetLabel(subscription.read)} → ${queryResults[subscription.qid]} [${status[subscription.qid] ?? 'idle'}]`).join('\n')}\nRecent log:\n${log
      .slice(0, 8)
      .map((logLine) => `  [${logLine.ts}] ${logLine.text}`)
      .join(
        '\n'
      )}\n\nExplain exactly why these subscriptions were or weren't invalidated, and how Convex's real subscription manager does this.`;

  return (
    <div className="pg-sim">
      <div className="pg-sim-head">
        <div>
          <div className="pg-kicker">Simulator A</div>
          <h3>Sync engine & subscription invalidation</h3>
          <p className="pg-muted">
            Every query records a <b>read set</b> (index ranges it touched). Each commit's writes are intersected with
            every live read set. Only overlapping queries rerun; only their clients get a Transition.
          </p>
        </div>
        <CopyButton
          label="Copy state"
          get={() => buildPrompt('Convex', ['Playground', 'Sync simulator'], stateText())}
        />
      </div>

      <div className="pg-pipeline">
        {STAGES.map((stageLabel, stageIndex) => (
          <div
            key={stageLabel}
            className={`pg-stage ${stage === stageIndex ? 'on' : stage > stageIndex ? 'past' : ''}`}
          >
            <span>{stageIndex + 1}</span>
            {stageLabel}
          </div>
        ))}
      </div>

      <div className="pg-grid3">
        <div className="pg-panel">
          <div className="pg-panel-title">
            Write something <span className="pg-ts">server ts {ts}</span>
          </div>
          <div className="pg-form">
            <label>
              Insert into
              <select value={channel} onChange={(event) => setChannel(event.target.value)}>
                {CHANNELS.map((channelName) => (
                  <option key={channelName}>{channelName}</option>
                ))}
              </select>
            </label>
            <button
              disabled={busy}
              onClick={() => {
                const id = `m${nextId.current++}`;
                start({
                  label: `insert ${id} into "${channel}"`,
                  before: null,
                  after: { _id: id, _creationTime: ts + 10, channel, author: 'you', body: `msg ${id}` }
                });
              }}
            >
              ctx.db.insert
            </button>
          </div>
          <div className="pg-form">
            <label>
              Target doc
              <select value={target} onChange={(event) => setTarget(event.target.value)}>
                {docs.map((message) => (
                  <option key={message._id}>{message._id}</option>
                ))}
              </select>
            </label>
            <button
              disabled={busy || !targetMessage}
              onClick={() =>
                targetMessage &&
                start({
                  label: `patch ${targetMessage._id}.body`,
                  before: targetMessage,
                  after: { ...targetMessage, body: `${targetMessage.body} ✎` }
                })
              }
            >
              patch body
            </button>
            <button
              disabled={busy || !targetMessage}
              onClick={() =>
                targetMessage && start({ label: `delete ${targetMessage._id}`, before: targetMessage, after: null })
              }
            >
              delete
            </button>
          </div>
          <div className="pg-form">
            <label>
              Move doc to
              <select value={newCh} onChange={(event) => setNewCh(event.target.value)}>
                {CHANNELS.map((channelName) => (
                  <option key={channelName}>{channelName}</option>
                ))}
              </select>
            </label>
            <button
              disabled={busy || !targetMessage || targetMessage.channel === newCh}
              onClick={() =>
                targetMessage &&
                start({
                  label: `patch ${targetMessage._id}.channel "${targetMessage.channel}" → "${newCh}"`,
                  before: targetMessage,
                  after: { ...targetMessage, channel: newCh }
                })
              }
            >
              patch channel
            </button>
          </div>
          <p className="pg-hint">
            Try: move a doc from <i>general</i> to <i>dev</i>. Its <b>old</b> key leaves Alice's range — so Alice is
            invalidated even though nobody subscribes to dev.
          </p>
          <div className="pg-table">
            <div className="pg-tr pg-th">
              <span>_id</span>
              <span>channel</span>
              <span>body</span>
            </div>
            {[...docs]
              .sort(
                (left, right) => left.channel.localeCompare(right.channel) || left._creationTime - right._creationTime
              )
              .map((message) => (
                <div
                  key={message._id}
                  className={`pg-tr ${pending && (pending.after?._id === message._id || pending.before?._id === message._id) ? 'hot' : ''}`}
                >
                  <span>{message._id}</span>
                  <span>{message.channel}</span>
                  <span>{message.body}</span>
                </div>
              ))}
          </div>
          <div className="pg-muted pg-small">Rows shown in by_channel index order.</div>
        </div>

        <div className="pg-panel">
          <div className="pg-panel-title">Subscription manager</div>
          {SUBS.map((subscription) => (
            <div key={subscription.qid} className={`pg-sub ${status[subscription.qid] ?? ''}`}>
              <div className="pg-sub-top">
                <b>q{subscription.qid}</b>{' '}
                <span className="pg-mono">
                  {subscription.functionName}({subscription.argumentsText})
                </span>
              </div>
              <div className="pg-sub-read">
                read set: <span className="pg-mono">{readSetLabel(subscription.read)}</span>
              </div>
              <div className="pg-sub-status">
                {subscription.client} ·{' '}
                {status[subscription.qid] === 'invalidated'
                  ? '⚡ invalidated → rerun'
                  : status[subscription.qid] === 'unaffected'
                    ? '✓ no overlap — cached'
                    : status[subscription.qid] === 'checking'
                      ? '… intersecting'
                      : 'subscribed'}
              </div>
            </div>
          ))}
        </div>

        <div className="pg-panel">
          <div className="pg-panel-title">Clients (WebSocket)</div>
          {clients.map((client) => (
            <div key={client.name} className="pg-client" style={{ ['--c' as any]: client.color }}>
              <div className="pg-client-top">
                <b>{client.name}</b>
                <span className="pg-ts">version ts {client.ts}</span>
              </div>
              {SUBS.filter((subscription) => subscription.client === client.name).map((subscription) => (
                <div
                  key={`${subscription.qid}-${flash[subscription.qid] ?? 0}`}
                  className={`pg-result ${flash[subscription.qid] ? 'flash' : ''}`}
                >
                  <span className="pg-muted">useQuery({subscription.functionName})</span>
                  <span className="pg-mono">{queryResults[subscription.qid]}</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="pg-log">
        <div className="pg-panel-title">Event log</div>
        {log.map((logLine, index) => (
          <div key={log.length - index} className={`pg-log-line tone-${logLine.tone ?? 'm'}`}>
            <span className="pg-ts">[{logLine.ts}]</span> {logLine.text}
          </div>
        ))}
      </div>
    </div>
  );
}
