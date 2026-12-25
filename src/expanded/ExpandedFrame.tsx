import { Toaster } from '../engine/kit';
import { DEEPLY_BRAND } from '../engine/theme';
import { Themed } from '../platform/Themed';
import { ExpandedBackLink } from './ExpandedBackLink';
import '../chat/chat.css';
import '../chat/pane.css';
import './expanded.css';

import type { ReactNode } from 'react';

interface ExpandedFrameProps {
  title: string;
  children: ReactNode;
}

export const ExpandedFrame = ({ title, children }: ExpandedFrameProps) => (
  <Themed brand={DEEPLY_BRAND}>
    <div className="xwin">
      <div className="xwin-page">
        <header className="xwin-head">
          <ExpandedBackLink href="/" />
          <p className="xwin-title">{title}</p>
        </header>
        <main className="xwin-read">{children}</main>
      </div>
    </div>
    <Toaster />
  </Themed>
);
