interface PaneQuizDoneProps {
  correct: number;
  total: number;
  onRetake: () => void;
  onBack: () => void;
}

export const PaneQuizDone = ({ correct, total, onRetake, onBack }: PaneQuizDoneProps) => (
  <div className="pquiz-done" role="status">
    <p className="pquiz-score">
      {correct} of {total} right
    </p>
    <p className="pquiz-note">Your answers went to the chat, which posts a review of them beside this pane.</p>
    <div className="pquiz-actions">
      <button type="button" className="btn primary" onClick={onBack}>
        Back to the module
      </button>
      <button type="button" className="btn ghost" onClick={onRetake}>
        Take it again
      </button>
    </div>
  </div>
);
