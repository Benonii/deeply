import { useMemo, useState } from 'react';
import type { Challenge } from '../../convex/lib/courseSchema';
import { buildPrompt, Code, CopyButton } from './kit';
import { useLesson } from './lesson';
import { Inline } from './md';
import { useProgress } from './progress';

const optionLetter = (index: number) => String.fromCharCode(65 + index);

function Card({
  challenge,
  solved,
  onSolve,
  course,
  subject
}: {
  challenge: Challenge;
  solved: boolean;
  onSolve: () => void;
  course: string;
  subject: string;
}) {
  const [pick, setPick] = useState<number | null>(null);
  const { recordActivity } = useLesson();
  const copy = () =>
    buildPrompt(
      subject,
      [course, 'Challenge', challenge.id],
      `${challenge.q}\n${challenge.code ? `\n\`\`\`\n${challenge.code}\n\`\`\`\n` : ''}\nOptions:\n${challenge.options.map((option, index) => `${optionLetter(index)}. ${option}`).join('\n')}\n\n${pick !== null ? `My answer: ${optionLetter(pick)} (${pick === challenge.answer ? 'correct' : `wrong, correct is ${optionLetter(challenge.answer)}`}).\nExplanation shown: ${challenge.explain}` : 'I have not answered yet. Give me a hint first, not the answer.'}\n\nExplain the underlying idea and why each wrong option is wrong.`
    );
  return (
    <article className={`ch-card ${solved ? 'solved' : ''}`}>
      <header className="ch-head">
        <span className="ch-meta">
          {challenge.topic} · {'●'.repeat(challenge.difficulty)}
          {'○'.repeat(3 - challenge.difficulty)}
          {challenge.type !== 'mcq' ? ` · ${challenge.type === 'bug' ? 'spot the bug' : 'predict'}` : ''}
        </span>
        <span className="ch-right">
          {solved && <span className="ch-solved">Solved</span>}
          <CopyButton label="Copy as a prompt for Claude" get={copy} />
        </span>
      </header>
      <div className="check-q">
        <Inline text={challenge.q} />
      </div>
      {challenge.code && (
        <Code title={challenge.type === 'bug' ? 'find the bug' : 'code'} lang="text" code={challenge.code} />
      )}
      <div className="check-opts">
        {challenge.options.map((option, index) => (
          <button
            key={index}
            disabled={pick !== null}
            className={pick === null ? '' : index === challenge.answer ? 'right' : index === pick ? 'wrong' : 'dim'}
            onClick={() => {
              setPick(index);
              if (index === challenge.answer) onSolve();
              if (challenge.conceptId)
                recordActivity({
                  conceptId: challenge.conceptId,
                  subjectId: `challenge:${challenge.id}`,
                  detail: { kind: 'quizAnswer', choice: index, isCorrect: index === challenge.answer }
                });
            }}
          >
            <span className="opt-letter">{optionLetter(index)}</span>
            <span>
              <Inline text={option} />
            </span>
          </button>
        ))}
      </div>
      {pick !== null && (
        <div className={`check-explain ${pick === challenge.answer ? 'ok' : 'no'}`}>
          <strong>{pick === challenge.answer ? 'Correct.' : 'Not quite.'}</strong> <Inline text={challenge.explain} />
          <button className="link" onClick={() => setPick(null)}>
            Try again
          </button>
        </div>
      )}
    </article>
  );
}

export function PackChallenges({
  challenges,
  course,
  subject
}: {
  challenges: Challenge[];
  course: string;
  subject: string;
}) {
  const { progress, solve } = useProgress();
  const topics = useMemo(() => [...new Set(challenges.map((challenge) => challenge.topic))], [challenges]);
  const [topic, setTopic] = useState<string | null>(null);
  const [boss, setBoss] = useState(false);
  const list = challenges.filter((challenge) => !!challenge.boss === boss && (!topic || challenge.topic === topic));
  const solved = challenges.filter((challenge) => progress.challenges[challenge.id]).length;
  return (
    <div className="ch-page">
      <header className="page-head">
        <div className="eyebrow">Practice · {challenges.length} challenges</div>
        <h1>Challenges</h1>
        <p className="lede">
          Answer before you look anything up. Each challenge has an Ask button that copies it, with your answer, as a
          prompt for Claude.
        </p>
        <div className="ch-score">
          <div className="bar">
            <span style={{ width: `${(solved / Math.max(1, challenges.length)) * 100}%` }} />
          </div>
          <span>
            {solved}/{challenges.length} solved
          </span>
        </div>
      </header>
      <div className="ch-filters">
        <div className="seg">
          <button className={!boss ? 'on' : ''} onClick={() => setBoss(false)}>
            Challenges
          </button>
          {challenges.some((challenge) => challenge.boss) && (
            <button className={boss ? 'on' : ''} onClick={() => setBoss(true)}>
              Boss level
            </button>
          )}
        </div>
        <div className="chips">
          <button className={`chip ${topic === null ? 'on' : ''}`} onClick={() => setTopic(null)}>
            All
          </button>
          {topics.map((topicName) => (
            <button
              key={topicName}
              className={`chip ${topic === topicName ? 'on' : ''}`}
              onClick={() => setTopic(topicName)}
            >
              {topicName}
            </button>
          ))}
        </div>
      </div>
      <div className="ch-list">
        {list.map((challenge) => (
          <Card
            key={challenge.id}
            challenge={challenge}
            course={course}
            subject={subject}
            solved={!!progress.challenges[challenge.id]}
            onSolve={() => solve(challenge.id)}
          />
        ))}
        {list.length === 0 && <p className="muted">No challenges here.</p>}
      </div>
    </div>
  );
}
