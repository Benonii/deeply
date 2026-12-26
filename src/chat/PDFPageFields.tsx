import { useId } from 'react';

import type { OpenedPDF } from '../pdf/types';

interface PDFPageFieldsProps {
  pdf: OpenedPDF;
  firstPage: string;
  lastPage: string;
  problem: string | null;
  onChange: (firstPage: string, lastPage: string) => void;
}

const CHOSEN_BY_HAND = '';

export const PDFPageFields = ({ pdf, firstPage, lastPage, problem, onChange }: PDFPageFieldsProps) => {
  const problemID = useId();
  const chosenChapter = pdf.chapters.findIndex(
    (chapter) => String(chapter.firstPage) === firstPage && String(chapter.lastPage) === lastPage
  );

  const chooseChapter = (chapterIndex: string) => {
    if (chapterIndex === CHOSEN_BY_HAND) return;
    const chapter = pdf.chapters[Number(chapterIndex)];
    onChange(String(chapter.firstPage), String(chapter.lastPage));
  };

  const pageField = {
    className: 'chat-dialog-field',
    type: 'number',
    inputMode: 'numeric',
    min: 1,
    max: pdf.pageCount,
    'aria-invalid': problem !== null,
    'aria-describedby': problemID
  } as const;

  return (
    <>
      {pdf.chapters.length > 1 && (
        <label className="pdf-course-field">
          <span>Chapter</span>
          <select
            className="chat-dialog-field"
            value={chosenChapter === -1 ? CHOSEN_BY_HAND : chosenChapter}
            onChange={(event) => chooseChapter(event.target.value)}
          >
            <option value={CHOSEN_BY_HAND}>Pages chosen below</option>
            {pdf.chapters.map((chapter, chapterIndex) => (
              <option key={`${chapter.firstPage} ${chapter.title}`} value={chapterIndex}>
                {chapter.title} ({chapter.firstPage} to {chapter.lastPage})
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="pdf-course-pages">
        <label className="pdf-course-field">
          <span>First page</span>
          <input {...pageField} value={firstPage} onChange={(event) => onChange(event.target.value, lastPage)} />
        </label>
        <label className="pdf-course-field">
          <span>Last page</span>
          <input {...pageField} value={lastPage} onChange={(event) => onChange(firstPage, event.target.value)} />
        </label>
      </div>
      <p className="chat-dialog-problem" id={problemID} aria-live="polite" hidden={problem === null}>
        {problem}
      </p>
    </>
  );
};
