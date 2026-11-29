import { useMemo, useState } from 'react';
import { Code, CopyButton, buildPrompt } from '../../../engine/kit';
import { useProgress } from '../../../engine/progress';
import { challenges, Challenge, ChoiceChallenge, OrderChallenge, TOPIC_LABEL, Topic } from './challenges';

const optionLetter = (index: number) => String.fromCharCode(65 + index);

function shuffle<T>(entries: T[], seed: string) {
  let state = [...seed].reduce((total, character) => total + character.charCodeAt(0), 7);
  const random = () => (state = (state * 9301 + 49297) % 233280) / 233280;
  const shuffled = entries.map((entry, index) => ({ entry, index }));
  for (let index = shuffled.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  if (shuffled.every((slot, position) => slot.index === position)) shuffled.reverse();
  return shuffled;
}

function ChoiceCard({
  challenge,
  solved,
  onSolve
}: {
  challenge: ChoiceChallenge;
  solved: boolean;
  onSolve: () => void;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const copy = () =>
    buildPrompt(
      'Convex',
      ['Playground', 'Challenge', challenge.title],
      `${challenge.question}\n${challenge.code ? `\n\`\`\`ts\n${challenge.code}\n\`\`\`\n` : ''}\nOptions:\n${challenge.options.map((option, index) => `${optionLetter(index)}. ${option}`).join('\n')}\n\n${pick !== null ? `My answer: ${optionLetter(pick)} (${pick === challenge.answer ? 'correct' : `wrong — correct is ${optionLetter(challenge.answer)}`}).` : 'I have not answered yet — give me a hint first, not the answer.'}\nExplanation shown: ${pick !== null ? challenge.explain : '(hidden)'}\n\nExplain the underlying Convex mechanism and why each wrong option is wrong.`
    );
  return (
    <>
      <div className="pg-q">{challenge.question}</div>
      {challenge.code && <Code title={challenge.kind === 'bug' ? 'find the bug' : 'code'} code={challenge.code} />}
      <div className="pg-opts">
        {challenge.options.map((option, index) => (
          <button
            key={index}
            disabled={pick !== null}
            className={pick === null ? '' : index === challenge.answer ? 'right' : index === pick ? 'wrong' : 'dim'}
            onClick={() => {
              setPick(index);
              if (index === challenge.answer) onSolve();
            }}
          >
            <span className="pg-letter">{optionLetter(index)}</span>
            <span>{option}</span>
          </button>
        ))}
      </div>
      {pick !== null && (
        <div className={`pg-explain ${pick === challenge.answer ? 'ok' : 'no'}`}>
          <b>{pick === challenge.answer ? 'Correct.' : `Not quite — it's ${optionLetter(challenge.answer)}.`}</b>{' '}
          {challenge.explain}
          <div className="pg-row">
            <button className="ghost" onClick={() => setPick(null)}>
              Try again
            </button>
            <CopyButton label="Ask Claude why" get={copy} />
          </div>
        </div>
      )}
      {pick === null && (
        <div className="pg-row pg-end">
          <CopyButton label="Copy for a hint" get={copy} />
          {solved && <span className="pg-solved-tag">solved before</span>}
        </div>
      )}
    </>
  );
}

function OrderCard({
  challenge,
  solved,
  onSolve
}: {
  challenge: OrderChallenge;
  solved: boolean;
  onSolve: () => void;
}) {
  const pool = useMemo(() => shuffle(challenge.steps, challenge.id), [challenge]);
  const [seq, setSeq] = useState<number[]>([]);
  const done = seq.length === challenge.steps.length;
  const correct = done && seq.every((entry, position) => entry === position);
  const copy = () =>
    buildPrompt(
      'Convex',
      ['Playground', 'Ordering challenge', challenge.title],
      `${challenge.question}\nCorrect order:\n${challenge.steps.map((x, index) => `${index + 1}. ${x}`).join('\n')}\n\nMy order:\n${seq.map((itemIndex, position) => `${position + 1}. ${challenge.steps[itemIndex]}`).join('\n') || '(none yet)'}\n\nExplain why each step must happen in this order, and what component of Convex performs it.`
    );
  return (
    <>
      <div className="pg-q">
        {challenge.question} <span className="pg-muted">Click steps in order.</span>
      </div>
      <div className="pg-order">
        <div className="pg-order-pool">
          {pool.map(({ entry, index }) => (
            <button
              key={index}
              disabled={seq.includes(index)}
              onClick={() => {
                const nextSequence = [...seq, index];
                setSeq(nextSequence);
                if (
                  nextSequence.length === challenge.steps.length &&
                  nextSequence.every((entry, position) => entry === position)
                )
                  onSolve();
              }}
            >
              {entry}
            </button>
          ))}
        </div>
        <ol className="pg-order-seq">
          {seq.map((itemIndex, position) => (
            <li key={itemIndex} className={done ? (itemIndex === position ? 'right' : 'wrong') : ''}>
              {challenge.steps[itemIndex]}
            </li>
          ))}
          {!done && <li className="pg-placeholder">…</li>}
        </ol>
      </div>
      {done && (
        <div className={`pg-explain ${correct ? 'ok' : 'no'}`}>
          <b>{correct ? 'Correct order.' : 'Some steps are out of place (red).'}</b> {challenge.explain}
          {!correct && (
            <ol className="pg-small">
              {challenge.steps.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ol>
          )}
        </div>
      )}
      <div className="pg-row pg-end">
        {seq.length > 0 && (
          <button className="ghost" onClick={() => setSeq([])}>
            Reset
          </button>
        )}
        <CopyButton label="Ask Claude" get={copy} />
        {solved && <span className="pg-solved-tag">solved before</span>}
      </div>
    </>
  );
}

export function ChallengeCard({ challenge }: { challenge: Challenge }) {
  const { progress, solve } = useProgress();
  const solved = !!progress.challenges[challenge.id];
  return (
    <article className={`pg-card ${solved ? 'solved' : ''} ${challenge.boss ? 'boss' : ''}`}>
      <header>
        <span className="pg-tag">{TOPIC_LABEL[challenge.topic]}</span>
        <span className="pg-tag kind">{challenge.kind === 'mcq' ? 'concept' : challenge.kind}</span>
        <span className="pg-diff" title={`difficulty ${challenge.difficulty}/3`}>
          {'●'.repeat(challenge.difficulty)}
          {'○'.repeat(3 - challenge.difficulty)}
        </span>
        {solved && <span className="pg-check">✓</span>}
      </header>
      <h4>{challenge.title}</h4>
      {challenge.kind === 'order' ? (
        <OrderCard challenge={challenge} solved={solved} onSolve={() => solve(challenge.id)} />
      ) : (
        <ChoiceCard challenge={challenge} solved={solved} onSolve={() => solve(challenge.id)} />
      )}
    </article>
  );
}

export function Challenges({ boss = false }: { boss?: boolean }) {
  const { progress } = useProgress();
  const [topic, setTopic] = useState<Topic | 'all'>('all');
  const [hideSolved, setHideSolved] = useState(false);
  const pool = challenges.filter((challenge) => !!challenge.boss === boss);
  const list = pool.filter(
    (challenge) => (topic === 'all' || challenge.topic === topic) && (!hideSolved || !progress.challenges[challenge.id])
  );
  const solvedN = pool.filter((challenge) => progress.challenges[challenge.id]).length;
  const topics = Array.from(new Set(pool.map((challenge) => challenge.topic)));

  return (
    <div className="pg-challenges">
      <div className="pg-scorebar">
        <div className="pg-score">
          <b>{solvedN}</b>/{pool.length} solved
        </div>
        <div className="pg-meter">
          <span style={{ width: `${(solvedN / pool.length) * 100}%` }} />
        </div>
        <label className="pg-toggle">
          <input type="checkbox" checked={hideSolved} onChange={(event) => setHideSolved(event.target.checked)} /> hide
          solved
        </label>
      </div>
      {boss ? (
        <p className="pg-muted">
          Six scenarios that each combine several mechanisms. If you can explain <i>why</i> the right answer works in
          terms of read sets, OCC, timestamps and function types, you're there.
        </p>
      ) : (
        <div className="pg-chips">
          <button className={topic === 'all' ? 'on' : ''} onClick={() => setTopic('all')}>
            All ({pool.length})
          </button>
          {topics.map((topicName) => (
            <button key={topicName} className={topic === topicName ? 'on' : ''} onClick={() => setTopic(topicName)}>
              {TOPIC_LABEL[topicName]}{' '}
              <small>
                {pool.filter((challenge) => challenge.topic === topicName && progress.challenges[challenge.id]).length}/
                {pool.filter((challenge) => challenge.topic === topicName).length}
              </small>
            </button>
          ))}
        </div>
      )}
      <div className="pg-cards">
        {list.map((challenge) => (
          <ChallengeCard key={challenge.id} challenge={challenge} />
        ))}
        {list.length === 0 && <div className="pg-muted">Nothing left here. Nice.</div>}
      </div>
    </div>
  );
}
