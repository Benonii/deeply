import { useState } from 'react';
import { Link } from '@farm.js/core/client';

import { GOAL_MAX_LENGTH, TOPIC_MAX_LENGTH } from '../../convex/lib/courseRequests';
import { COST } from '../../convex/lib/pricing';
import { PDF_PAGE_LIMIT } from '../../convex/pdf/limits';
import { useCredits } from '../account';
import { readPageRangeProblem } from '../pdf/pageRanges';
import { PDFPageFields } from './PDFPageFields';
import { usePDFCourseStart } from './pdfCourseHooks';

import type { FormEvent } from 'react';
import type { OpenedPDF, PDFCourseProgress } from '../pdf/types';

interface PDFCourseFormProps {
  pdf: OpenedPDF;
  onCancel: () => void;
}

function readStartLabel(progress: PDFCourseProgress | null): string {
  if (!progress) return `Build course · ${COST.generateCourse} credits`;
  if (progress.kind === 'preparing') return 'Preparing the pages…';
  return progress.fraction < 1 ? `Uploading ${Math.floor(progress.fraction * 100)}%` : 'Starting…';
}

export const PDFCourseForm = ({ pdf, onCancel }: PDFCourseFormProps) => {
  const credits = useCredits();
  const { progress, problem, start } = usePDFCourseStart(pdf, onCancel);
  const [title, setTitle] = useState(pdf.title.slice(0, TOPIC_MAX_LENGTH));
  const [goal, setGoal] = useState('');
  const [firstPage, setFirstPage] = useState('1');
  const [lastPage, setLastPage] = useState(String(Math.min(pdf.pageCount, PDF_PAGE_LIMIT)));
  const range = { firstPage: Number(firstPage), lastPage: Number(lastPage) };
  const rangeProblem = readPageRangeProblem(range, pdf.pageCount, PDF_PAGE_LIMIT);
  const isShortOfCredits = typeof credits === 'number' && credits < COST.generateCourse;
  const needsCredits = isShortOfCredits || problem?.kind === 'outOfCredits';
  const isSending = progress !== null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!rangeProblem && !isSending) void start({ title, goal, range });
  };

  return (
    <form onSubmit={submit}>
      <fieldset className="pdf-course-fields" disabled={isSending}>
        <label className="pdf-course-field">
          <span>Course title</span>
          <input
            className="chat-dialog-field"
            type="text"
            autoComplete="off"
            required
            minLength={3}
            maxLength={TOPIC_MAX_LENGTH}
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </label>
        <PDFPageFields
          pdf={pdf}
          firstPage={firstPage}
          lastPage={lastPage}
          problem={rangeProblem}
          onChange={(nextFirstPage, nextLastPage) => {
            setFirstPage(nextFirstPage);
            setLastPage(nextLastPage);
          }}
        />
        <label className="pdf-course-field">
          <span>What do you want to learn from it? (optional)</span>
          <textarea
            className="chat-dialog-field"
            rows={2}
            maxLength={GOAL_MAX_LENGTH}
            value={goal}
            onChange={(event) => setGoal(event.target.value)}
          />
        </label>
      </fieldset>
      {problem?.kind === 'message' && (
        <p className="chat-dialog-problem" role="alert">
          {problem.message}
        </p>
      )}
      <p className="pdf-course-note">
        {needsCredits ? (
          <>
            A course costs {COST.generateCourse} credits and you have {credits ?? 0}.{' '}
            <Link href="/account">Get more credits</Link>
          </>
        ) : (
          'Every lesson comes from these pages and links back to them. If the build fails, your credits come back.'
        )}
      </p>
      <div className="chat-dialog-actions">
        <button
          className="chat-dialog-button is-primary"
          type="submit"
          disabled={isSending || needsCredits || rangeProblem !== null}
        >
          {readStartLabel(progress)}
        </button>
        <button className="chat-dialog-button is-quiet" type="button" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
};
