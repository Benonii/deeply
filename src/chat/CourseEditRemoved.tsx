import { useState } from 'react';

import { isLongRemoval, shortenRemoval } from './courseEdits';

interface CourseEditRemovedProps {
  text: string;
}

export const CourseEditRemoved = ({ text }: CourseEditRemovedProps) => {
  const [isExpanded, setIsExpanded] = useState(false);
  if (!isLongRemoval(text) || isExpanded) return <del>{text}</del>;
  return (
    <>
      <del>{shortenRemoval(text)}</del>{' '}
      <button type="button" className="lcard-link cedit-more" onClick={() => setIsExpanded(true)}>
        Show removed text
      </button>{' '}
    </>
  );
};
