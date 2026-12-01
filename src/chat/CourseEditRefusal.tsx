import { GlassLayer } from '../engine/GlassLayer';

interface CourseEditRefusalProps {
  notes: string[];
}

export const CourseEditRefusal = ({ notes }: CourseEditRefusalProps) => {
  if (notes.length === 0) return null;
  return (
    <article className="lcard cedit is-refused glass-surface" aria-label="Course edit not saved">
      <GlassLayer />
      <span className="lcard-kicker">Edit not saved · the checks found</span>
      <ul className="cedit-notes">
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </article>
  );
};
