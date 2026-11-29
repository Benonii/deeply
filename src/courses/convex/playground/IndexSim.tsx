import { useMemo, useState } from 'react';
import { CopyButton, buildPrompt, Code } from '../../../engine/kit';

type Task = { _id: string; _creationTime: number; team: string; status: string; priority: number };
const TEAMS = ['ai', 'core', 'infra', 'web'];
const STATUSES = ['doing', 'done', 'todo'];

function seeded(count: number) {
  let seed = 42;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from(
    { length: count },
    (_, index): Task => ({
      _id: `t${String(index + 1).padStart(2, '0')}`,
      _creationTime: 1000 + index,
      team: TEAMS[Math.floor(random() * TEAMS.length)],
      status: STATUSES[Math.floor(random() * STATUSES.length)],
      priority: 1 + Math.floor(random() * 5)
    })
  );
}
const DOCS = seeded(40);

type IndexName = 'by_creation_time' | 'by_team' | 'by_team_status' | 'by_status_priority';
const INDEX_FIELDS: Record<IndexName, (keyof Task)[]> = {
  by_creation_time: ['_creationTime'],
  by_team: ['team', '_creationTime'],
  by_team_status: ['team', 'status', '_creationTime'],
  by_status_priority: ['status', 'priority', '_creationTime']
};

type Plan = {
  id: string;
  label: string;
  index: IndexName;
  code: (inputs: QueryInputs) => string;
  range: (inputs: QueryInputs) => ((task: Task) => boolean) | string;
  rangeLabel: (inputs: QueryInputs) => string;
  filter: (inputs: QueryInputs) => (task: Task) => boolean;
};
type QueryInputs = { team: string; status: string; minPri: number };

const all = () => true;
const PLANS: Plan[] = [
  {
    id: 'scan',
    label: '.filter() only (full table scan)',
    index: 'by_creation_time',
    code: (inputs) =>
      `ctx.db.query("tasks")\n  .filter((q) => q.and(\n    q.eq(q.field("team"), "${inputs.team}"),\n    q.eq(q.field("status"), "${inputs.status}")))\n  .collect()`,
    range: () => all,
    rangeLabel: () => 'by_creation_time: (−∞, +∞) — the entire table',
    filter: (inputs) => (task) => task.team === inputs.team && task.status === inputs.status
  },
  {
    id: 'team',
    label: 'withIndex by_team + .filter(status)',
    index: 'by_team',
    code: (inputs) =>
      `ctx.db.query("tasks")\n  .withIndex("by_team", (q) => q.eq("team", "${inputs.team}"))\n  .filter((q) => q.eq(q.field("status"), "${inputs.status}"))\n  .collect()`,
    range: (inputs) => (task) => task.team === inputs.team,
    rangeLabel: (inputs) => `by_team: ["${inputs.team}", *]`,
    filter: (inputs) => (task) => task.status === inputs.status
  },
  {
    id: 'team_status',
    label: 'withIndex by_team_status eq + eq',
    index: 'by_team_status',
    code: (inputs) =>
      `ctx.db.query("tasks")\n  .withIndex("by_team_status", (q) =>\n    q.eq("team", "${inputs.team}").eq("status", "${inputs.status}"))\n  .collect()`,
    range: (inputs) => (task) => task.team === inputs.team && task.status === inputs.status,
    rangeLabel: (inputs) => `by_team_status: ["${inputs.team}", "${inputs.status}", *]`,
    filter: () => all
  },
  {
    id: 'status_pri',
    label: 'by_status_priority eq + gte range',
    index: 'by_status_priority',
    code: (inputs) =>
      `ctx.db.query("tasks")\n  .withIndex("by_status_priority", (q) =>\n    q.eq("status", "${inputs.status}").gte("priority", ${inputs.minPri}))\n  .filter((q) => q.eq(q.field("team"), "${inputs.team}"))\n  .collect()`,
    range: (inputs) => (task) => task.status === inputs.status && task.priority >= inputs.minPri,
    rangeLabel: (inputs) => `by_status_priority: ["${inputs.status}", ${inputs.minPri}] … ["${inputs.status}", +∞]`,
    filter: (inputs) => (task) => task.team === inputs.team
  },
  {
    id: 'skip',
    label: '✗ by_team_status, eq on status only',
    index: 'by_team_status',
    code: (inputs) =>
      `ctx.db.query("tasks")\n  .withIndex("by_team_status", (q) => q.eq("status", "${inputs.status}"))\n  .collect()`,
    range: () =>
      'Type error / invalid range: index ranges must constrain fields in index order. You cannot skip "team" and jump to "status". Use an index that starts with status, or eq("team", …) first.',
    rangeLabel: () => 'invalid',
    filter: () => all
  },
  {
    id: 'range_then_eq',
    label: '✗ range on priority, then eq',
    index: 'by_status_priority',
    code: (inputs) =>
      `ctx.db.query("tasks")\n  .withIndex("by_status_priority", (q) =>\n    q.gte("priority", ${inputs.minPri}))\n  .collect()`,
    range: () =>
      'Invalid: the first field of by_status_priority is "status". A range expression must be zero or more .eq() on a prefix, then at most one lower and one upper bound on the NEXT field.',
    rangeLabel: () => 'invalid',
    filter: () => all
  }
];

function keyOf(task: Task, indexName: IndexName) {
  return INDEX_FIELDS[indexName].map((field) => task[field]);
}
function cmp(left: any[], right: any[]) {
  for (let index = 0; index < left.length; index++) {
    if (left[index] < right[index]) return -1;
    if (left[index] > right[index]) return 1;
  }
  return 0;
}

export function IndexSim() {
  const [planId, setPlanId] = useState('scan');
  const [inputs, setInputs] = useState<QueryInputs>({ team: 'core', status: 'todo', minPri: 3 });
  const [probe, setProbe] = useState<{ team: string; status: string; priority: number }>({
    team: 'core',
    status: 'done',
    priority: 2
  });
  const plan = PLANS.find((x) => x.id === planId)!;
  const range = plan.range(inputs);
  const error = typeof range === 'string' ? range : null;

  const sorted = useMemo(
    () => [...DOCS].sort((left, right) => cmp(keyOf(left, plan.index), keyOf(right, plan.index))),
    [plan.index]
  );
  const inRange = (task: Task) => (typeof range === 'function' ? range(task) : false);
  const filt = plan.filter(inputs);
  const scanned = error ? 0 : sorted.filter(inRange).length;
  const returned = error ? 0 : sorted.filter((task) => inRange(task) && filt(task)).length;

  const probeTask: Task = { _id: 'new', _creationTime: 2000, ...probe };
  const probeHits = !error && inRange(probeTask);
  const probeReturned = probeHits && filt(probeTask);

  const stateText = () =>
    `Index simulator. Table "tasks" has 40 docs.\nQuery:\n${plan.code(inputs)}\n\n${error ? `Error: ${error}` : `Index used: ${plan.index} [${INDEX_FIELDS[plan.index].join(', ')}]\nRead set: ${plan.rangeLabel(inputs)}\nDocs scanned: ${scanned}, returned: ${returned}.`}\nProbe write: insert {team:"${probe.team}", status:"${probe.status}", priority:${probe.priority}} → ${probeHits ? `INVALIDATES the subscription${probeReturned ? '' : ' even though it would be filtered out of the results'}` : 'does NOT invalidate'}.\n\nExplain the cost, the read set, and how I should choose indexes for this access pattern.`;

  return (
    <div className="pg-sim">
      <div className="pg-sim-head">
        <div>
          <div className="pg-kicker">Simulator C</div>
          <h3>Indexes, scan cost & read sets</h3>
          <p className="pg-muted">
            Convex has no query planner: <b>you</b> pick the index. <span className="pg-mono">withIndex</span> narrows
            the contiguous range that gets scanned; <span className="pg-mono">.filter()</span> just discards rows{' '}
            <i>after</i> reading them. The scanned range — not the returned rows — is the read set.
          </p>
        </div>
        <CopyButton
          label="Copy state"
          get={() => buildPrompt('Convex', ['Playground', 'Index simulator'], stateText())}
        />
      </div>

      <div className="pg-toolbar">
        <div className="pg-chips">
          {PLANS.map((x) => (
            <button key={x.id} className={x.id === planId ? 'on' : ''} onClick={() => setPlanId(x.id)}>
              {x.label}
            </button>
          ))}
        </div>
      </div>
      <div className="pg-toolbar">
        <label>
          team{' '}
          <select value={inputs.team} onChange={(event) => setInputs({ ...inputs, team: event.target.value })}>
            {TEAMS.map((team) => (
              <option key={team}>{team}</option>
            ))}
          </select>
        </label>
        <label>
          status{' '}
          <select value={inputs.status} onChange={(event) => setInputs({ ...inputs, status: event.target.value })}>
            {STATUSES.map((status) => (
              <option key={status}>{status}</option>
            ))}
          </select>
        </label>
        <label>
          min priority{' '}
          <select value={inputs.minPri} onChange={(event) => setInputs({ ...inputs, minPri: +event.target.value })}>
            {[1, 2, 3, 4, 5].map((priority) => (
              <option key={priority}>{priority}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="pg-grid2 pg-grid-wide">
        <div>
          <Code title="query" code={plan.code(inputs)} />
          {error ? (
            <div className="pg-error">{error}</div>
          ) : (
            <div className="pg-stats">
              <div>
                <span>{scanned}</span>docs scanned
              </div>
              <div>
                <span>{returned}</span>returned
              </div>
              <div>
                <span>{scanned ? Math.round((returned / scanned) * 100) : 0}%</span>efficiency
              </div>
            </div>
          )}
          {!error && (
            <div className="pg-panel">
              <div className="pg-panel-title">Read set (what the subscription watches)</div>
              <div className="pg-mono">{plan.rangeLabel(inputs)}</div>
            </div>
          )}
          <div className="pg-panel">
            <div className="pg-panel-title">Would this write invalidate the subscription?</div>
            <div className="pg-toolbar">
              <label>
                team{' '}
                <select value={probe.team} onChange={(event) => setProbe({ ...probe, team: event.target.value })}>
                  {TEAMS.map((team) => (
                    <option key={team}>{team}</option>
                  ))}
                </select>
              </label>
              <label>
                status{' '}
                <select value={probe.status} onChange={(event) => setProbe({ ...probe, status: event.target.value })}>
                  {STATUSES.map((status) => (
                    <option key={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label>
                priority{' '}
                <select
                  value={probe.priority}
                  onChange={(event) => setProbe({ ...probe, priority: +event.target.value })}
                >
                  {[1, 2, 3, 4, 5].map((priority) => (
                    <option key={priority}>{priority}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className={`pg-verdict ${probeHits ? 'hit' : 'miss'}`}>
              {error
                ? '—'
                : probeHits
                  ? probeReturned
                    ? '⚡ Invalidates: the new doc lands inside the scanned range and is part of the result.'
                    : '⚡ Invalidates anyway: it lands inside the scanned range, so the query reruns — then .filter() throws it away. Wasted work.'
                  : '✓ No rerun: the key falls outside every range this query read.'}
            </div>
          </div>
        </div>
        <div className="pg-panel">
          <div className="pg-panel-title">
            {plan.index} <span className="pg-ts">[{INDEX_FIELDS[plan.index].join(', ')}]</span>
          </div>
          <div className="pg-legend">
            <span className="sc" /> scanned & filtered out <span className="rt" /> returned
          </div>
          <div className="pg-idx">
            {sorted.map((task) => {
              const sc = inRange(task),
                rt = sc && filt(task);
              return (
                <div key={task._id} className={`pg-idx-row ${rt ? 'rt' : sc ? 'sc' : ''}`}>
                  <span className="pg-mono">
                    {keyOf(task, plan.index)
                      .map((keyPart) => (typeof keyPart === 'string' ? `"${keyPart}"` : keyPart))
                      .join(', ')}
                  </span>
                  <span className="pg-muted">
                    {task._id} · {task.team}/{task.status}/p{task.priority}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
