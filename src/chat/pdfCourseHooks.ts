import { useEffect, useRef, useState } from 'react';
import { navigateTo } from '@farm.js/core/client';
import { useConvex } from 'convex/react';
import { anyApi } from 'convex/server';

import { formatWait } from '../../convex/lib/chat';
import { openSignIn } from '../account';
import { readChatPath } from '../lib/routes';
import { openPDF } from '../pdf/openPDF';
import { closePDF } from '../pdf/pdfLibrary';
import { preparePages } from '../pdf/preparePages';
import { readSendingProblem, sendPages } from '../pdf/sendPages';

import type { ClipboardEvent, DragEvent } from 'react';
import type { StartPDFCourseOutcome } from '../../convex/pdf/types';
import type { OpenedPDF, PDFCourseChoice, PDFCourseProblem, PDFCourseProgress, PDFOpening } from '../pdf/types';

const SIGN_IN_REASON = 'Sign in to build a course from a PDF.';

const findPDF = (files: FileList) =>
  [...files].find((file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'));

export function usePDFChoice() {
  const [file, setFile] = useState<File | null>(null);
  const catchPDF = (event: DragEvent | ClipboardEvent, files: FileList) => {
    const chosenPDF = findPDF(files);
    if (!chosenPDF) return;
    event.preventDefault();
    event.stopPropagation();
    setFile(chosenPDF);
  };
  return {
    file,
    choosePDF: setFile,
    clearPDF: () => setFile(null),
    catchDroppedPDF: (event: DragEvent) => catchPDF(event, event.dataTransfer.files),
    catchPastedPDF: (event: ClipboardEvent) => catchPDF(event, event.clipboardData.files)
  };
}

export function usePDFOpening(file: File): PDFOpening | null {
  const [opening, setOpening] = useState<PDFOpening | null>(null);
  useEffect(() => {
    let isClosed = false;
    const pendingOpening = openPDF(file);
    void pendingOpening.then((finishedOpening) => {
      if (!isClosed) setOpening(finishedOpening);
    });
    return () => {
      isClosed = true;
      void pendingOpening.then((finishedOpening) => {
        if (finishedOpening.kind === 'opened') void closePDF(finishedOpening.pdf.document);
      });
    };
  }, [file]);
  return opening;
}

function readRefusal(outcome: Exclude<StartPDFCourseOutcome, { kind: 'started' }>): PDFCourseProblem {
  if (outcome.kind === 'outOfCredits') return outcome;
  if (outcome.kind === 'rejected') return { kind: 'message', message: outcome.problem };
  if (outcome.kind === 'signedOut') return { kind: 'message', message: SIGN_IN_REASON };
  return {
    kind: 'message',
    message: `You have started many courses. Try again in ${formatWait(outcome.retryAfterMs)}.`
  };
}

export function usePDFCourseStart(pdf: OpenedPDF, onStarted: () => void) {
  const client = useConvex();
  const [progress, setProgress] = useState<PDFCourseProgress | null>(null);
  const [problem, setProblem] = useState<PDFCourseProblem | null>(null);
  const controllerReference = useRef<AbortController | null>(null);
  useEffect(() => () => controllerReference.current?.abort(), []);

  const send = async (
    { title, goal, range }: PDFCourseChoice,
    signal: AbortSignal
  ): Promise<PDFCourseProblem | null> => {
    setProgress({ kind: 'preparing' });
    const prepared = await preparePages(pdf, range);
    if (prepared.kind === 'refused') return { kind: 'message', message: prepared.problem };
    const onProgress = (fraction: number) => setProgress({ kind: 'uploading', fraction });
    const sentPages = await sendPages(client, prepared, { signal, onProgress });
    if (signal.aborted) return null;
    const course = { title, goal, filename: pdf.filename, ...sentPages };
    const outcome: StartPDFCourseOutcome = await client.mutation(anyApi.pdf.courses.start, course);
    if (outcome.kind === 'signedOut') openSignIn(SIGN_IN_REASON);
    if (outcome.kind !== 'started') return readRefusal(outcome);
    onStarted();
    navigateTo(readChatPath(outcome.chatId));
    return null;
  };

  const start = async (choice: PDFCourseChoice) => {
    const controller = new AbortController();
    controllerReference.current = controller;
    setProblem(null);
    try {
      setProblem(await send(choice, controller.signal));
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error instanceof Error ? error.message : String(error));
      setProblem({ kind: 'message', message: readSendingProblem(error) });
    } finally {
      setProgress(null);
    }
  };

  return { progress, problem, start };
}
