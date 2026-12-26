import { useEffect, useRef, useState } from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

import { useModalDialog } from '../lib/useModalDialog';
import { useDrawnPage } from './pageHooks';
import './pageViewer.css';

import type { KeyboardEvent } from 'react';
import type { PageQuote } from '../../convex/lib/courseSchema';
import type { PDFPageSource } from '../../convex/pdf/types';

interface PageViewerProps {
  slug: string;
  pageQuote: PageQuote;
  onClose: () => void;
}

const STEP_KEYS: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1 };

export const PageViewer = ({ slug, pageQuote, onClose }: PageViewerProps) => {
  const { dialogReference, close, keepEscapeInside } = useModalDialog();
  const canvasReference = useRef<HTMLCanvasElement>(null);
  const markReference = useRef<HTMLSpanElement>(null);
  const [pageNumber, setPageNumber] = useState(pageQuote.page);
  const source = useQuery(anyApi.pdf.courses.pageSource, { slug, pageNumber }) as PDFPageSource | null | undefined;
  const isQuotedPage = pageNumber === pageQuote.page;
  const page = useDrawnPage(source, canvasReference, isQuotedPage ? pageQuote.quote : null);
  const [edges, setEdges] = useState({ firstPage: pageNumber, lastPage: pageNumber, filename: '' });
  if (source && source.filename !== edges.filename) setEdges(source);

  useEffect(() => {
    if (page.kind === 'drawn') markReference.current?.scrollIntoView({ block: 'center', inline: 'center' });
  }, [page]);

  const step = (direction: number) =>
    setPageNumber((current) => Math.min(edges.lastPage, Math.max(edges.firstPage, current + direction)));
  const handleKeys = (event: KeyboardEvent) => {
    keepEscapeInside(event);
    if (STEP_KEYS[event.key]) step(STEP_KEYS[event.key]);
  };

  return (
    <dialog
      ref={dialogReference}
      className="page-viewer"
      aria-label={`Page ${pageNumber} of ${edges.filename || 'the PDF'}`}
      onClose={onClose}
      onKeyDown={handleKeys}
    >
      <header className="page-viewer-head">
        <p className="page-viewer-name">
          <span>{edges.filename}</span>
          <strong aria-live="polite">Page {pageNumber}</strong>
        </p>
        <button
          type="button"
          onClick={() => step(-1)}
          disabled={pageNumber <= edges.firstPage}
          aria-label="Previous page"
        >
          <ChevronLeft size={18} aria-hidden />
        </button>
        <button type="button" onClick={() => step(1)} disabled={pageNumber >= edges.lastPage} aria-label="Next page">
          <ChevronRight size={18} aria-hidden />
        </button>
        <button type="button" onClick={close} aria-label="Close">
          <X size={18} aria-hidden />
        </button>
      </header>
      <div className="page-viewer-stage" aria-busy={page.kind === 'loading'}>
        <div className={`page-viewer-sheet is-${page.kind}`}>
          <canvas ref={canvasReference} />
          {page.kind === 'drawn' &&
            page.marks.map((mark, markIndex) => (
              <span
                key={`${mark.left} ${mark.top}`}
                ref={markIndex === 0 ? markReference : undefined}
                className="page-viewer-mark"
                style={{
                  left: `${mark.left * 100}%`,
                  top: `${mark.top * 100}%`,
                  width: `${mark.width * 100}%`,
                  height: `${mark.height * 100}%`
                }}
              />
            ))}
        </div>
        {page.kind === 'failed' && (
          <p className="page-viewer-problem" role="alert">
            This page could not be opened. Close it and try again.
          </p>
        )}
      </div>
      {isQuotedPage && (
        <footer className="page-viewer-foot">
          <q>{pageQuote.quote}</q>
          {!pageQuote.isChecked && (
            <p>This page is a scan with no stored text, so compare these words with the picture yourself.</p>
          )}
        </footer>
      )}
    </dialog>
  );
};
