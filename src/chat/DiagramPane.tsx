import { Workflow } from 'lucide-react';
import { useEffect, useRef } from 'react';

import { DrawnDiagram } from './DiagramToolCard';
import { PaneIcon } from './PaneIcon';
import { useEscapeToClose } from './paneHooks';

import type { DrawableDiagram } from '../../convex/lib/types';

interface DiagramPaneProps {
  diagram: DrawableDiagram;
  isSheet: boolean;
  isClosing: boolean;
  onClose: () => void;
}

export const DiagramPane = ({ diagram, isSheet, isClosing, onClose }: DiagramPaneProps) => {
  const paneReference = useRef<HTMLElement>(null);
  useEscapeToClose(!isClosing, onClose);
  useEffect(() => {
    paneReference.current?.focus({ preventScroll: true });
  }, []);
  return (
    <section
      ref={paneReference}
      className={`cpane cpane-diagram ${isSheet ? 'cpane-sheet' : 'cpane-split'} ${isClosing ? 'is-closing' : ''}`}
      tabIndex={-1}
      {...(isSheet ? { role: 'dialog', 'aria-modal': true } : { role: 'region' })}
      aria-label={diagram.title}
    >
      <header className="cpane-head">
        <span className="cpane-mark cpane-mark-diagram" aria-hidden>
          <Workflow size={16} strokeWidth={1.75} />
        </span>
        <p className="cpane-diagram-title">{diagram.title}</p>
        <div className="cpane-actions">
          <button className="cpane-button" type="button" aria-label="Close the diagram" title="Close" onClick={onClose}>
            <PaneIcon name="close" />
          </button>
        </div>
      </header>
      <div className="cpane-read cpane-diagram-body">
        <DrawnDiagram key={JSON.stringify(diagram)} diagram={diagram} />
      </div>
    </section>
  );
};
