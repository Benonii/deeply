import { useState } from 'react';
import { useMutation } from 'convex/react';
import { anyApi } from 'convex/server';
import { GraduationCap } from 'lucide-react';

import { CourseCardSkeleton } from './CourseCardSkeleton';
import { LiveRequestCard } from './LiveRequestCard';
import { NewChatNote } from './NewChatNote';
import { useActiveChatId } from './chatHooks';
import { readCourseOfferDecision, saveCourseOfferDecision } from './offerDecisions';
import { usePaneControl } from './paneControl';

import type { ToolCallMessagePartProps } from '@assistant-ui/react';
import type { OfferCourseOutcome, StartOfferedCourseOutcome } from '../../convex/lib/types';
import type { CourseOfferDecision } from '../types';

const START_FAILED_MESSAGE = 'The course could not be started. Try again.';

type OfferedCourse = Extract<OfferCourseOutcome, { kind: 'offered' }>;

interface CourseOfferConfirmProps {
  chatId: string;
  offer: OfferedCourse;
  onDecided: (decision: CourseOfferDecision) => void;
}

const CourseOfferConfirm = ({ chatId, offer, onDecided }: CourseOfferConfirmProps) => {
  const startOffered = useMutation(anyApi.courseRequests.startOffered);
  const [isStarting, setIsStarting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const start = async () => {
    setIsStarting(true);
    setProblem(null);
    try {
      const outcome = (await startOffered({
        chatId,
        topic: offer.topic,
        ...(offer.goal ? { goal: offer.goal } : {})
      })) as StartOfferedCourseOutcome;
      if (outcome.kind === 'rejected') {
        setProblem(outcome.problem);
        setIsStarting(false);
        return;
      }
      onDecided({ ...outcome, kind: 'started' });
    } catch (error) {
      console.error(error instanceof Error ? error.message : String(error));
      setProblem(START_FAILED_MESSAGE);
      setIsStarting(false);
    }
  };
  return (
    <section className="ccard subcourse-confirm course-offer" aria-label="Course offer">
      <div className="ccard-head">
        <span className="ccard-state subcourse-kicker">
          <GraduationCap size={14} aria-hidden />
          Course
        </span>
      </div>
      <p className="course-offer-topic">{offer.topic}</p>
      {offer.goal && <p className="course-offer-goal">{offer.goal}</p>}
      {problem && (
        <p className="subcourse-problem" role="alert">
          {problem}
        </p>
      )}
      <div className="subcourse-actions">
        <button
          className="btn ghost"
          type="button"
          onClick={() => onDecided({ kind: 'declined' })}
          disabled={isStarting}
        >
          Not now
        </button>
        <button className="btn primary" type="button" onClick={() => void start()} disabled={isStarting}>
          {isStarting ? 'Starting…' : 'Build course'}
        </button>
      </div>
    </section>
  );
};

export const OfferCourseToolCard = ({
  toolCallId,
  result,
  status
}: ToolCallMessagePartProps<unknown, OfferCourseOutcome>) => {
  const chatId = useActiveChatId();
  const { activeRow } = usePaneControl();
  const offerId = `${chatId}:${toolCallId}`;
  const [decision, setDecision] = useState<CourseOfferDecision | null>(() => readCourseOfferDecision(offerId));
  if (status.type === 'incomplete') return <p className="chat-note">That course could not be offered.</p>;
  if (!result || !chatId) return <CourseCardSkeleton />;
  if (result.kind === 'rejected') return <p className="chat-note">{result.problem}</p>;
  if (decision?.kind === 'declined') return <p className="chat-note">Course not started.</p>;
  if (decision?.kind === 'started') {
    return (
      <>
        {decision.isInNewChat && <NewChatNote chatId={decision.chatId} />}
        <LiveRequestCard requestId={decision.requestId} />
      </>
    );
  }
  const chatRequestId = activeRow?.id === chatId ? activeRow.requestId : null;
  if (chatRequestId) return <LiveRequestCard requestId={chatRequestId} />;
  const decide = (next: CourseOfferDecision) => {
    saveCourseOfferDecision(offerId, next);
    setDecision(next);
  };
  return <CourseOfferConfirm chatId={chatId} offer={result} onDecided={decide} />;
};
