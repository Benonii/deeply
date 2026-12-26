import { useEffect, useState } from 'react';

import { readTextRuns } from './openPDF';
import { closePDF, openPDFBytes } from './pdfLibrary';
import { markQuote } from './quoteMarks';

import type { RefObject } from 'react';
import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { PDFPageSource } from '../../convex/pdf/types';
import type { DrawnPage, PageDrawing, PageMark, SliceOpening } from './types';

const DRAWN_WIDTH = 1700;

const PAPER_COLOR = '#ffffff';

async function openSlice(sliceURL: string): Promise<PDFDocumentProxy> {
  const response = await fetch(sliceURL);
  if (!response.ok) throw new Error(`The page did not load: ${response.status}`);
  return openPDFBytes(new Uint8Array(await response.arrayBuffer()));
}

function useSlice(sliceURL: string | undefined): SliceOpening | null {
  const [opening, setOpening] = useState<SliceOpening | null>(null);
  useEffect(() => {
    if (!sliceURL) return;
    let isClosed = false;
    const pendingDocument = openSlice(sliceURL);
    pendingDocument.then(
      (document) => !isClosed && setOpening({ kind: 'opened', sliceURL, document }),
      () => !isClosed && setOpening({ kind: 'failed', sliceURL })
    );
    return () => {
      isClosed = true;
      pendingDocument.then(closePDF, () => undefined);
    };
  }, [sliceURL]);
  return opening?.sliceURL === sliceURL ? opening : null;
}

async function drawPage(
  document: PDFDocumentProxy,
  { positionInSlice, canvas, quote, signal }: PageDrawing
): Promise<PageMark[]> {
  const page = await document.getPage(positionInSlice);
  signal.throwIfAborted();
  const scale = DRAWN_WIDTH / page.getViewport({ scale: 1 }).width;
  const viewport = page.getViewport({ scale });
  canvas.width = Math.floor(viewport.width);
  canvas.height = Math.floor(viewport.height);
  const rendering = page.render({ canvas, viewport, background: PAPER_COLOR });
  signal.addEventListener('abort', () => rendering.cancel(), { once: true });
  await rendering.promise;
  return quote ? markQuote(await readTextRuns(page), quote, viewport) : [];
}

export function useDrawnPage(
  source: PDFPageSource | null | undefined,
  canvasReference: RefObject<HTMLCanvasElement | null>,
  quote: string | null
): DrawnPage {
  const slice = useSlice(source?.sliceURL);
  const [drawn, setDrawn] = useState<{ pageNumber: number; page: DrawnPage } | null>(null);
  const pageNumber = source?.pageNumber;
  const positionInSlice = source?.positionInSlice;
  const document = slice?.kind === 'opened' ? slice.document : null;

  useEffect(() => {
    const canvas = canvasReference.current;
    if (!document || !canvas || pageNumber === undefined || positionInSlice === undefined) return;
    const controller = new AbortController();
    const { signal } = controller;
    drawPage(document, { positionInSlice, canvas, quote, signal }).then(
      (marks) => !signal.aborted && setDrawn({ pageNumber, page: { kind: 'drawn', marks } }),
      () => !signal.aborted && setDrawn({ pageNumber, page: { kind: 'failed' } })
    );
    return () => controller.abort();
  }, [document, positionInSlice, pageNumber, quote, canvasReference]);

  if (source === null || slice?.kind === 'failed') return { kind: 'failed' };
  return drawn && drawn.pageNumber === pageNumber ? drawn.page : { kind: 'loading' };
}
