import { CODE_VIEW_LABELS } from './codeViews';

import type { CodeView } from '../types';

interface CodeViewSwitchProps {
  views: CodeView[];
  shownView: CodeView;
  onChoose: (view: CodeView) => void;
}

export const CodeViewSwitch = ({ views, shownView, onChoose }: CodeViewSwitchProps) => (
  <span className="code-view-switch">
    {views.map((view) => (
      <button
        key={view}
        type="button"
        aria-pressed={view === shownView}
        className={view === shownView ? 'code-view-option on' : 'code-view-option'}
        onClick={() => onChoose(view)}
      >
        <span>{CODE_VIEW_LABELS[view]}</span>
      </button>
    ))}
  </span>
);
