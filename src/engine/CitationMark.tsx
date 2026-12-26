import { lazy, Suspense, useContext, useState } from 'react';
import { createPortal } from 'react-dom';

import { readGeneratedCourseSlug } from '../../convex/player/courseSource';
import { LessonContext } from './lesson';

const PageViewer = lazy(async () => ({ default: (await import('../pdf/PageViewer')).PageViewer }));

interface CitationMarkProps {
  citationID: string;
}

export const CitationMark = ({ citationID }: CitationMarkProps) => {
  const { courseId, pageQuotes } = useContext(LessonContext);
  const [isOpen, setIsOpen] = useState(false);
  const pageQuote = pageQuotes[citationID];
  const slug = readGeneratedCourseSlug(courseId);
  if (!pageQuote || !slug)
    return (
      <sup className="cite-mark" aria-hidden>
        ◦
      </sup>
    );
  return (
    <>
      <button
        type="button"
        className="page-cite"
        aria-haspopup="dialog"
        aria-label={`Open page ${pageQuote.page} of the PDF`}
        onClick={() => setIsOpen(true)}
      >
        p. {pageQuote.page}
      </button>
      {isOpen &&
        createPortal(
          <Suspense>
            <PageViewer slug={slug} pageQuote={pageQuote} onClose={() => setIsOpen(false)} />
          </Suspense>,
          document.body
        )}
    </>
  );
};
