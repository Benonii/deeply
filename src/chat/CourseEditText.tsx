import { useState } from 'react';

const SHORT_TEXT_LENGTH = 420;

interface CourseEditTextProps {
  label: string;
  text: string;
  isOld: boolean;
}

export const CourseEditText = ({ label, text, isOld }: CourseEditTextProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const isLong = text.length > SHORT_TEXT_LENGTH;
  return (
    <section className={`cedit-side ${isOld ? 'is-old' : 'is-new'}`} aria-label={label}>
      <span className="cedit-label">{label}</span>
      <p className={`cedit-text ${isLong && !isExpanded ? 'is-clamped' : ''}`}>{text}</p>
      {isLong && (
        <button type="button" className="lcard-link cedit-more" onClick={() => setIsExpanded(!isExpanded)}>
          {isExpanded ? 'Show less' : 'Show all'}
        </button>
      )}
    </section>
  );
};
