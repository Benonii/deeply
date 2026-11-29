import { useState } from 'react';
import { CopyButton, buildPrompt } from '../../../engine/kit';

type DocumentId = 'counter' | 'stats';
type Version = { ts: number; storedValue: number };
type Commit = { ts: number; by: string; writes: DocumentId[] };
type Mut = {
  name: 'A' | 'B';
  step: 0 | 1 | 2 | 3 | 4;
  beginTs: number | null;
  read: number | null;
  attempts: number;
  note: string;
};

const STEP_LABELS = ['begin (snapshot ts)', 'ctx.db.get', 'ctx.db.patch (buffered)', 'commit'];

export function OccSim() {
  const [hist, setHist] = useState<Record<DocumentId, Version[]>>({
    counter: [{ ts: 100, storedValue: 5 }],
    stats: [{ ts: 100, storedValue: 0 }]
  });
  const [ts, setTs] = useState(100);
  const [log, setLog] = useState<Commit[]>([{ ts: 100, by: 'seed', writes: ['counter', 'stats'] }]);
  const [bOther, setBOther] = useState(false);
  const [events, setEvents] = useState<string[]>([
    'Both mutations: read a doc, write value + 1. Click steps in any interleaving.'
  ]);
  const fresh = (name: 'A' | 'B'): Mut => ({ name, step: 0, beginTs: null, read: null, attempts: 0, note: '' });
  const [muts, setMuts] = useState<Record<'A' | 'B', Mut>>({ A: fresh('A'), B: fresh('B') });

  const documentOf = (mutationName: 'A' | 'B'): DocumentId => (mutationName === 'B' && bOther ? 'stats' : 'counter');
  const valueAt = (id: DocumentId, at: number, history = hist) =>
    [...history[id]].reverse().find((version) => version.ts <= at)!.storedValue;
  const latest = (id: DocumentId) => hist[id][hist[id].length - 1].storedValue;
  const ev = (eventText: string) => setEvents((currentEvents) => [eventText, ...currentEvents].slice(0, 30));

  function advance(name: 'A' | 'B') {
    const mutation = muts[name];
    const id = documentOf(name);
    const upd = (changes: Partial<Mut>) => setMuts((ms) => ({ ...ms, [name]: { ...ms[name], ...changes } }));
    if (mutation.step === 0) {
      upd({ step: 1, beginTs: ts, note: `snapshot at ts ${ts}` });
      ev(`${name}: begins, reading from snapshot ts ${ts}.`);
    } else if (mutation.step === 1) {
      const snapshotValue = valueAt(id, mutation.beginTs!);
      upd({ step: 2, read: snapshotValue, note: `read ${id} = ${snapshotValue} (read set: {${id}})` });
      ev(`${name}: ctx.db.get(${id}) → ${snapshotValue} as of ts ${mutation.beginTs}. Read set now {${id}}.`);
    } else if (mutation.step === 2) {
      upd({ step: 3, note: `buffered write ${id} = ${mutation.read! + 1}` });
      ev(`${name}: patch ${id} = ${mutation.read! + 1} — buffered in the transaction, invisible to others.`);
    } else if (mutation.step === 3) {
      const conflicting = log.filter((commit) => commit.ts > mutation.beginTs! && commit.writes.includes(id));
      if (conflicting.length) {
        const firstConflict = conflicting[0];
        upd({
          step: 0,
          beginTs: null,
          read: null,
          attempts: mutation.attempts + 1,
          note: `OCC conflict with ${firstConflict.by}@ts ${firstConflict.ts} → retrying`
        });
        ev(
          `${name}: COMMIT REJECTED. ${firstConflict.by} wrote ${id} at ts ${firstConflict.ts}, after ${name}'s snapshot ts ${mutation.beginTs}. Buffered writes discarded; Convex re-runs ${name} from scratch (deterministic, so safe). Without OCC this would be a lost update.`
        );
      } else {
        const nts = ts + 1;
        setTs(nts);
        setHist((history) => ({ ...history, [id]: [...history[id], { ts: nts, storedValue: mutation.read! + 1 }] }));
        setLog((currentLog) => [...currentLog, { ts: nts, by: name, writes: [id] }]);
        upd({ step: 4, note: `committed ${id} = ${mutation.read! + 1} at ts ${nts}` });
        ev(`${name}: committed at ts ${nts}. No commit since ts ${mutation.beginTs} touched its read set {${id}}.`);
      }
    }
  }

  function runToEnd(name: 'A' | 'B') {
    const mutation = { ...muts[name] };
    const id = documentOf(name);
    if (mutation.step === 4) return;
    const begin = mutation.step === 0 ? ts : mutation.beginTs!;
    const conflict = mutation.step > 0 && log.some((commit) => commit.ts > begin && commit.writes.includes(id));
    const startTs = conflict ? ts : begin;
    const read = valueAt(id, startTs);
    const nts = ts + 1;
    setTs(nts);
    setHist((history) => ({ ...history, [id]: [...history[id], { ts: nts, storedValue: read + 1 }] }));
    setLog((currentLog) => [...currentLog, { ts: nts, by: name, writes: [id] }]);
    setMuts((ms) => ({
      ...ms,
      [name]: {
        ...mutation,
        step: 4,
        beginTs: startTs,
        read,
        attempts: mutation.attempts + (conflict ? 1 : 0),
        note: `committed ${id} = ${read + 1} at ts ${nts}`
      }
    }));
    ev(
      conflict
        ? `${name}: conflict detected → automatic retry at ts ${startTs} reads ${read} → commits ${read + 1} at ts ${nts}.`
        : `${name}: ran to completion and committed ${id} = ${read + 1} at ts ${nts}.`
    );
  }

  function reset() {
    setHist({ counter: [{ ts: 100, storedValue: 5 }], stats: [{ ts: 100, storedValue: 0 }] });
    setTs(100);
    setLog([{ ts: 100, by: 'seed', writes: ['counter', 'stats'] }]);
    setMuts({ A: fresh('A'), B: fresh('B') });
    setEvents(['Reset. Classic race: A begins, B begins, A reads, B reads, A commits, B commits.']);
  }

  function scriptRace() {
    reset();
    setEvents(['Scripted race loaded — click B → commit to watch the conflict.']);
    setMuts({
      A: { name: 'A', step: 4, beginTs: 100, read: 5, attempts: 0, note: 'committed counter = 6 at ts 101' },
      B: { name: 'B', step: 3, beginTs: 100, read: 5, attempts: 0, note: 'buffered write counter = 6' }
    });
    setHist((history) => ({
      ...history,
      counter: [
        { ts: 100, storedValue: 5 },
        { ts: 101, storedValue: 6 }
      ]
    }));
    setLog([
      { ts: 100, by: 'seed', writes: ['counter', 'stats'] },
      { ts: 101, by: 'A', writes: ['counter'] }
    ]);
    setTs(101);
  }

  const stateText = () =>
    `OCC simulator. Current ts ${ts}. B reads ${bOther ? 'a DIFFERENT doc (stats)' : 'the SAME doc (counter)'}.\nVersions:\n  counter: ${hist.counter.map((version) => `${version.storedValue}@${version.ts}`).join(', ')}\n  stats: ${hist.stats.map((version) => `${version.storedValue}@${version.ts}`).join(', ')}\nMutation A: step ${muts.A.step}, ${muts.A.note}, retries ${muts.A.attempts}\nMutation B: step ${muts.B.step}, ${muts.B.note}, retries ${muts.B.attempts}\nEvents:\n${events
      .slice(0, 8)
      .map((event) => `  ${event}`)
      .join(
        '\n'
      )}\n\nExplain what Convex's committer is doing here, why the conflict happened (or didn't), and how this relates to serializability.`;

  return (
    <div className="pg-sim">
      <div className="pg-sim-head">
        <div>
          <div className="pg-kicker">Simulator B</div>
          <h3>Optimistic concurrency control (OCC)</h3>
          <p className="pg-muted">
            Mutations never lock. They read a snapshot, buffer writes, and the committer rejects any commit whose{' '}
            <b>read set</b> was written by someone else after the snapshot. Rejected mutations are retried
            automatically.
          </p>
        </div>
        <CopyButton
          label="Copy state"
          get={() => buildPrompt('Convex', ['Playground', 'OCC simulator'], stateText())}
        />
      </div>

      <div className="pg-toolbar">
        <label className="pg-toggle">
          <input
            type="checkbox"
            checked={bOther}
            onChange={(event) => {
              setBOther(event.target.checked);
            }}
          />{' '}
          B reads & writes a different doc (<span className="pg-mono">stats</span>)
        </label>
        <button onClick={scriptRace}>Load classic race</button>
        <button onClick={reset}>Reset</button>
      </div>

      <div className="pg-grid2">
        {(['A', 'B'] as const).map((mutationName) => {
          const mutation = muts[mutationName];
          return (
            <div
              key={mutationName}
              className={`pg-panel pg-mut ${mutation.note.includes('conflict') ? 'conflict' : ''} ${mutation.step === 4 ? 'done' : ''}`}
            >
              <div className="pg-panel-title">
                Mutation {mutationName}{' '}
                <span className="pg-ts">{mutation.attempts ? `retries: ${mutation.attempts}` : ''}</span>
              </div>
              <div className="pg-mono pg-small pg-muted">{`const d = await ctx.db.get(${documentOf(mutationName)}Id);\nawait ctx.db.patch(d._id, { value: d.value + 1 });`}</div>
              <div className="pg-steps">
                {STEP_LABELS.map((stepLabel, stepIndex) => (
                  <div
                    key={stepLabel}
                    className={`pg-step ${mutation.step > stepIndex ? 'past' : mutation.step === stepIndex ? 'next' : ''}`}
                  >
                    {stepIndex + 1}. {stepLabel}
                  </div>
                ))}
              </div>
              <div className="pg-note">{mutation.note || 'not started'}</div>
              <div className="pg-row">
                <button disabled={mutation.step === 4} onClick={() => advance(mutationName)}>
                  {mutation.step === 4 ? 'Committed' : `Step: ${STEP_LABELS[mutation.step]}`}
                </button>
                <button className="ghost" disabled={mutation.step === 4} onClick={() => runToEnd(mutationName)}>
                  Run to commit
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <div className="pg-grid2">
        <div className="pg-panel">
          <div className="pg-panel-title">
            MVCC versions <span className="pg-ts">ts {ts}</span>
          </div>
          {(['counter', 'stats'] as DocumentId[]).map((id) => (
            <div key={id} className="pg-versions">
              <span className="pg-mono">{id}</span>
              {hist[id].map((version) => (
                <span key={version.ts} className="pg-ver">
                  {version.storedValue}
                  <small>@{version.ts}</small>
                </span>
              ))}
            </div>
          ))}
          <div className="pg-panel-title" style={{ marginTop: 14 }}>
            Commit log
          </div>
          {log.map((commit) => (
            <div key={commit.ts + commit.by} className="pg-mono pg-small">
              ts {commit.ts} · {commit.by} wrote {commit.writes.join(', ')}
            </div>
          ))}
          <div className="pg-final">
            counter = <b>{latest('counter')}</b>
            {muts.A.step === 4 && muts.B.step === 4 && !bOther && (
              <span> — {latest('counter') === 7 ? '✓ both increments preserved (serializable)' : ''}</span>
            )}
          </div>
        </div>
        <div className="pg-panel pg-events">
          <div className="pg-panel-title">What happened</div>
          {events.map((event, index) => (
            <div
              key={events.length - index}
              className={`pg-log-line ${event.includes('REJECTED') || event.includes('conflict') ? 'tone-r' : 'tone-m'}`}
            >
              {event}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
