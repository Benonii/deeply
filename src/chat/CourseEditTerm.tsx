import type { TermChange } from '../../convex/edits/types';

interface CourseEditTermProps {
  change: TermChange;
}

export const CourseEditTerm = ({ change: { term, definition, firstUse } }: CourseEditTermProps) => (
  <div className="cedit-diff">
    <section className="cedit-block is-added" aria-label="New glossary entry">
      <span className="cedit-label">New glossary entry</span>
      <p className="cedit-prose">
        <strong className="cedit-term">{term}</strong> {definition}
      </p>
    </section>
    <section className="cedit-block" aria-label="First use">
      <span className="cedit-label">First use, marked in “{firstUse.sectionTitle}”</span>
      <p className="cedit-prose">
        {firstUse.textBefore}
        <ins>{firstUse.termText}</ins>
        {firstUse.textAfter}
      </p>
    </section>
  </div>
);
