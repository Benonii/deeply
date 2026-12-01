import type { ReactNode } from 'react';

interface CourseEditFieldProps {
  label: string;
  children: ReactNode;
}

export const CourseEditField = ({ label, children }: CourseEditFieldProps) => (
  <section className="cedit-block is-changed" aria-label={label}>
    <span className="cedit-label">{label}</span>
    {children}
  </section>
);
