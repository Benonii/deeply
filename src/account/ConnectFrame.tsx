import type { ReactNode } from 'react';

interface ConnectFrameProps {
  title: string;
  children: ReactNode;
}

export const ConnectFrame = ({ title, children }: ConnectFrameProps) => (
  <div className="acc-page">
    <header className="acc-head">
      <h1>{title}</h1>
    </header>
    {children}
  </div>
);
