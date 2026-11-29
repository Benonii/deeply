import { useRef, useState } from 'react';
import { CopyButton, buildPrompt } from '../../../engine/kit';

type Todo = { id: string; text: string; optimistic?: boolean };
type Layer = { requestId: number; text: string; willFail: boolean; phase: 'sent' | 'committed' | 'failed' };

export function OptimisticSim() {
  const [server, setServer] = useState<Todo[]>([
    { id: 'a', text: 'learn read sets' },
    { id: 'b', text: 'learn OCC' }
  ]);
  const [serverTs, setServerTs] = useState(500);
  const [clientTs, setClientTs] = useState(500);
  const [layers, setLayers] = useState<Layer[]>([]);
  const [latency, setLatency] = useState(1800);
  const [text, setText] = useState('learn optimistic updates');
  const [log, setLog] = useState<string[]>(['Client view = server snapshot + optimistic layers (replayed in order).']);
  const nextRequestId = useRef(1);
  const ev = (entry: string) => setLog((currentLog) => [entry, ...currentLog].slice(0, 30));

  function send(willFail: boolean) {
    const requestId = nextRequestId.current++;
    setLayers((ls) => [...ls, { requestId, text, willFail, phase: 'sent' }]);
    ev(
      `#${requestId} mutation sent. withOptimisticUpdate ran locally: added "${text}" to the cached result of todos:list. UI updated instantly.`
    );
    setTimeout(() => {
      if (willFail) {
        setLayers((ls) => ls.filter((layer) => layer.requestId !== requestId));
        ev(
          `#${requestId} MutationResponse { success: false } → optimistic layer dropped. UI rolls back to the server state. The promise rejects.`
        );
        return;
      }
      setServerTs((currentTs) => {
        const commitTs = currentTs + 10;
        setServer((currentServer) => [...currentServer, { id: `s${requestId}`, text }]);
        setLayers((ls) =>
          ls.map((layer) => (layer.requestId === requestId ? { ...layer, phase: 'committed' } : layer))
        );
        ev(
          `#${requestId} MutationResponse { success: true, ts: ${commitTs} }. Layer stays until the client has a Transition at ≥ ts ${commitTs}.`
        );
        setTimeout(
          () => {
            setClientTs(commitTs);
            setLayers((ls) => ls.filter((layer) => layer.requestId !== requestId));
            ev(
              `Transition → end ts ${commitTs}: real query result includes the doc. Layer #${requestId} removed, remaining layers replayed on the new snapshot. Promise resolves now.`
            );
          },
          Math.max(400, latency / 3)
        );
        return commitTs;
      });
    }, latency);
  }

  const snapshot: Todo[] = server.filter(() => true).slice(0, server.length);
  const visibleServer = snapshot.filter(
    (todo) => !layers.some((layer) => layer.phase === 'committed' && `s${layer.requestId}` === todo.id)
  );
  const view: Todo[] = [
    ...visibleServer,
    ...layers.map((layer) => ({ id: `o${layer.requestId}`, text: layer.text, optimistic: true }))
  ];

  const stateText = () =>
    `Optimistic update simulator. Server ts ${serverTs}, client ts ${clientTs}, latency ${latency}ms.\nServer docs: ${server.map((todo) => todo.text).join(' | ')}\nPending optimistic layers: ${layers.map((layer) => `#${layer.requestId} "${layer.text}" (${layer.phase}${layer.willFail ? ', will fail' : ''})`).join('; ') || 'none'}\nLog:\n${log
      .slice(0, 8)
      .map((line) => `  ${line}`)
      .join(
        '\n'
      )}\n\nExplain how Convex's client layers optimistic updates, when they are dropped, and why it waits for the Transition rather than the mutation response.`;

  return (
    <div className="pg-sim">
      <div className="pg-sim-head">
        <div>
          <div className="pg-kicker">Simulator D</div>
          <h3>Optimistic updates & rollback</h3>
          <p className="pg-muted">
            An optimistic update is a local, temporary edit of cached query results. The client keeps it until the
            server state that <i>includes</i> the mutation arrives — so there is never a flicker between "optimistic"
            and "real".
          </p>
        </div>
        <CopyButton
          label="Copy state"
          get={() => buildPrompt('Convex', ['Playground', 'Optimistic update simulator'], stateText())}
        />
      </div>
      <div className="pg-toolbar">
        <input value={text} onChange={(event) => setText(event.target.value)} />
        <button onClick={() => send(false)}>Send (succeeds)</button>
        <button className="danger" onClick={() => send(true)}>
          Send (server throws)
        </button>
        <label>
          latency{' '}
          <input
            type="range"
            min={300}
            max={4000}
            step={100}
            value={latency}
            onChange={(event) => setLatency(+event.target.value)}
          />{' '}
          {latency}ms
        </label>
      </div>
      <div className="pg-grid3">
        <div className="pg-panel">
          <div className="pg-panel-title">
            Server (source of truth) <span className="pg-ts">ts {serverTs}</span>
          </div>
          {server.map((todo) => (
            <div key={todo.id} className="pg-todo">
              {todo.text}
            </div>
          ))}
        </div>
        <div className="pg-panel">
          <div className="pg-panel-title">Optimistic layers</div>
          {layers.length === 0 && <div className="pg-muted pg-small">none pending</div>}
          {layers.map((layer) => (
            <div key={layer.requestId} className={`pg-layer ${layer.phase}`}>
              #{layer.requestId} + "{layer.text}"{' '}
              <span className="pg-ts">{layer.phase === 'sent' ? 'in flight' : 'committed, awaiting Transition'}</span>
            </div>
          ))}
        </div>
        <div className="pg-panel">
          <div className="pg-panel-title">
            What useQuery returns <span className="pg-ts">client ts {clientTs}</span>
          </div>
          {view.map((todo) => (
            <div key={todo.id} className={`pg-todo ${todo.optimistic ? 'opt' : ''}`}>
              {todo.text}
              {todo.optimistic && <span className="pg-ts"> optimistic</span>}
            </div>
          ))}
        </div>
      </div>
      <div className="pg-log">
        <div className="pg-panel-title">Event log</div>
        {log.map((line, index) => (
          <div key={log.length - index} className={`pg-log-line ${line.includes('false') ? 'tone-r' : 'tone-m'}`}>
            {line}
          </div>
        ))}
      </div>
    </div>
  );
}
