import { useMemo, useState } from 'react';
import { openCode } from '../../engine/kit';
import { useLearningHost } from '../../engine/learningHost';
import { allRefs } from './code/index';
import type { CodeReference } from '../../engine/codeTypes';

const GROUPS: { prefix: string[]; title: string; blurb: string }[] = [
  {
    prefix: ['client.'],
    title: 'Browser client',
    blurb: 'convex-js: React hooks, BaseConvexClient, local query set, optimistic layer, WebSocket, protocol.'
  },
  {
    prefix: ['server.', 'values.'],
    title: 'Function SDK (runs inside the isolate)',
    blurb: 'convex-js: query/mutation wrappers, ctx.db builders, syscalls into Rust, validators, ids.'
  },
  { prefix: ['cli.'], title: 'CLI & deploy', blurb: 'convex-js: bundling with esbuild, pushing modules, codegen.' },
  {
    prefix: ['sync.'],
    title: 'Sync worker',
    blurb: 'convex-backend: one per WebSocket. Query set state, running queries, Transitions, mutations.'
  },
  {
    prefix: ['application.', 'cache.', 'runner.'],
    title: 'Application & function runner',
    blurb: 'convex-backend: entry points for queries/mutations, retry loops, the query cache.'
  },
  {
    prefix: ['isolate.'],
    title: 'V8 isolate host',
    blurb: 'convex-backend: embedding V8 in Rust, determinism, syscalls.'
  },
  {
    prefix: ['db.'],
    title: 'Database: transactions, OCC, subscriptions',
    blurb: 'convex-backend: snapshots, read sets, committer, write log, subscription matching.'
  },
  {
    prefix: ['persistence.', 'value.'],
    title: 'Persistence',
    blurb: 'convex-backend: the Persistence trait and the SQLite/Postgres tables underneath.'
  },
  {
    prefix: ['scheduler.', 'search.', 'storage.', 'node.', 'http.', 'local_backend.'],
    title: 'Platform features',
    blurb: 'convex-backend: scheduler, search, file storage, Node actions, HTTP routing.'
  }
];

export function SourceMap() {
  const [query, setQuery] = useState('');
  const learningHost = useLearningHost();
  const refs = useMemo(() => Object.values(allRefs), []);
  const match = (codeReference: CodeReference) =>
    !query ||
    `${codeReference.id} ${codeReference.title} ${codeReference.symbol} ${codeReference.path} ${codeReference.summary}`
      .toLowerCase()
      .includes(query.toLowerCase());
  return (
    <div className="srcmap">
      <header className="page-head">
        <div className="eyebrow">
          Source map · {refs.length} verified excerpts · get-convex/convex-backend + convex-js
        </div>
        <h1>The code behind the diagrams</h1>
        <p className="lede">
          Every excerpt is copied verbatim from Convex's open-source repos at a pinned commit and checked line by line
          against the real files. Open any one to read it with annotations, or follow the link to GitHub.
        </p>
        <input
          className="srcmap-search"
          placeholder="Search: committer, Transition, read set, syscall…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Search source excerpts"
        />
      </header>
      <div className="srcmap-groups">
        {GROUPS.map((group) => {
          const groupReferences = refs.filter(
            (codeReference) =>
              group.prefix.some((prefix) => codeReference.id.startsWith(prefix)) && match(codeReference)
          );
          if (!groupReferences.length) return null;
          return (
            <section key={group.title} className="srcmap-group">
              <h2>{group.title}</h2>
              <p className="muted">{group.blurb}</p>
              <div className="srcmap-list">
                {groupReferences.map((codeReference) => (
                  <button
                    key={codeReference.id}
                    className="srcmap-item"
                    onClick={() => openCode([codeReference.id], group.title, learningHost)}
                  >
                    <span className="srcmap-sym">{codeReference.symbol}</span>
                    <span className="srcmap-title">{codeReference.title}</span>
                    <span className="srcmap-path">
                      {codeReference.path}:{codeReference.startLine}
                    </span>
                    <span className="srcmap-sum">{codeReference.summary}</span>
                  </button>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
