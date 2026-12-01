import { CourseEditRemoved } from './CourseEditRemoved';

import type { WordPiece } from '../../convex/edits/types';

interface CourseEditWordsProps {
  pieces: WordPiece[];
}

export const CourseEditWords = ({ pieces }: CourseEditWordsProps) => (
  <p className="cedit-prose">
    {pieces.map((piece, index) => {
      const key = `${index}-${piece.mark}`;
      if (piece.mark === 'skip')
        return (
          <span key={key} className="cedit-skip">
            …{' '}
          </span>
        );
      if (piece.mark === 'added') return <ins key={key}>{piece.text}</ins>;
      if (piece.mark === 'removed') return <CourseEditRemoved key={key} text={piece.text} />;
      return <span key={key}>{piece.text}</span>;
    })}
  </p>
);
