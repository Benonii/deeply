import { useState } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';
import { navigateTo } from '@farm.js/core/client';

import { TOPIC_MAX_LENGTH, TOPIC_MIN_LENGTH } from '../../convex/lib/courseRequests';
import { readChatPath } from '../lib/routes';
import { PaneIcon } from './PaneIcon';
import { readAnchorLabel, readStartProblem, START_FAILED_MESSAGE } from './subCourseProposal';

import type { FormEvent, KeyboardEvent } from 'react';
import type { StartSubCourseOutcome, SubCourseProposal } from '../../convex/lib/types';
import type { SubCourseStartState } from '../types';

interface SubCourseConfirmProps {
  parentChatId: string;
  proposal: SubCourseProposal;
  onCancel: () => void;
  onStarted: (chatId: string) => void;
}

export const SubCourseConfirm = ({ parentChatId, proposal, onCancel, onStarted }: SubCourseConfirmProps) => {
  const [topic, setTopic] = useState(proposal.topic);
  const [startState, setStartState] = useState<SubCourseStartState>({ kind: 'idle' });
  const startSubCourse = useMutation(anyApi.subCourses.start);
  const isStarting = startState.kind === 'starting';
  const canStart = !isStarting && topic.trim().length >= TOPIC_MIN_LENGTH;
  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!canStart) return;
    setStartState({ kind: 'starting' });
    try {
      const goal = proposal.goal ? { goal: proposal.goal } : {};
      const outcome = (await startSubCourse({
        parentChatId,
        topic,
        ...goal,
        anchor: proposal.anchor
      })) as StartSubCourseOutcome;
      if (outcome.kind !== 'started') {
        setStartState({ kind: 'problem', message: readStartProblem(outcome) });
        return;
      }
      onStarted(outcome.chatId);
      navigateTo(readChatPath(outcome.chatId));
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      setStartState({ kind: 'problem', message: START_FAILED_MESSAGE });
    }
  };
  const submitOnEnter = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  };
  return (
    <form className="ccard subcourse-confirm" aria-label="Start a sub-course" onSubmit={(event) => void confirm(event)}>
      <div className="ccard-head">
        <span className="ccard-state subcourse-kicker">
          <PaneIcon name="deeper" />
          Go deeper
        </span>
      </div>
      <textarea
        className="subcourse-topic"
        aria-label="Sub-course topic"
        rows={1}
        value={topic}
        maxLength={TOPIC_MAX_LENGTH}
        onChange={(event) => setTopic(event.target.value.replace(/\s*\n\s*/g, ' '))}
        onKeyDown={submitOnEnter}
      />
      {proposal.anchor.quote && <p className="chat-selection-quote">{proposal.anchor.quote}</p>}
      <dl className="subcourse-facts">
        <dt>Assumes you know</dt>
        <dd>
          {proposal.parentCourseTitle}, through {readAnchorLabel(proposal)}
        </dd>
        <dt>Cost</dt>
        <dd>Same as any course</dd>
      </dl>
      {startState.kind === 'problem' && (
        <p className="subcourse-problem" role="alert">
          {startState.message}
        </p>
      )}
      <div className="subcourse-actions">
        <button className="btn ghost" type="button" onClick={onCancel} disabled={isStarting}>
          Cancel
        </button>
        <button className="btn primary" type="submit" disabled={!canStart}>
          {isStarting ? 'Starting…' : 'Start sub-course'}
        </button>
      </div>
    </form>
  );
};
