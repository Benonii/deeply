interface CourseEditUnchangedProps {
  count: number;
}

export const CourseEditUnchanged = ({ count }: CourseEditUnchangedProps) => (
  <p className="cedit-unchanged">
    {count} unchanged {count === 1 ? 'block' : 'blocks'}
  </p>
);
