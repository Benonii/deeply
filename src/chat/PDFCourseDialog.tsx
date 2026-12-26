import { useId } from 'react';

import { useModalDialog } from '../lib/useModalDialog';
import { PaneIcon } from './PaneIcon';
import { PDFCourseForm } from './PDFCourseForm';
import { usePDFOpening } from './pdfCourseHooks';
import './pdfCourse.css';

interface PDFCourseDialogProps {
  file: File;
  onClose: () => void;
}

export const PDFCourseDialog = ({ file, onClose }: PDFCourseDialogProps) => {
  const { dialogReference, close, keepEscapeInside } = useModalDialog();
  const headingID = useId();
  const opening = usePDFOpening(file);
  const pdf = opening?.kind === 'opened' ? opening.pdf : null;

  return (
    <dialog
      ref={dialogReference}
      className="chat-dialog pdf-course"
      aria-labelledby={headingID}
      onClose={onClose}
      onKeyDown={keepEscapeInside}
    >
      <h2 className="chat-dialog-title" id={headingID}>
        Build a course from a PDF
      </h2>
      <p className="pdf-course-file">
        <PaneIcon name="file" />
        <span className="pdf-course-filename">{file.name}</span>
        {pdf && <span className="pdf-course-count">{pdf.pageCount === 1 ? '1 page' : `${pdf.pageCount} pages`}</span>}
      </p>
      {opening === null && (
        <div className="pdf-course-opening" role="status" aria-label="Opening the PDF">
          <span />
          <span />
          <span />
        </div>
      )}
      {opening?.kind === 'refused' && (
        <p className="chat-dialog-problem" role="alert">
          {opening.problem}
        </p>
      )}
      {pdf ? (
        <PDFCourseForm pdf={pdf} onCancel={close} />
      ) : (
        <div className="chat-dialog-actions">
          <button className="chat-dialog-button is-quiet" type="button" onClick={close}>
            {opening === null ? 'Cancel' : 'Close'}
          </button>
        </div>
      )}
    </dialog>
  );
};
