import { LEVELS, SimplifiedView, useSimplify } from '../engine/simplify';
import { PaneIcon } from './PaneIcon';

import type { ReplySelection } from '../types';

interface QuoteSimplifyProps {
  selection: ReplySelection;
  onReply: () => void;
  onClose: () => void;
}

const SIMPLIFY_CONTEXT = 'A passage from a reply in a learning chat';

export const QuoteSimplify = ({ selection, onReply, onClose }: QuoteSimplifyProps) => {
  const simplify = useSimplify(
    () => selection.text,
    () => SIMPLIFY_CONTEXT
  );
  return (
    <>
      <p className="chat-selection-quote">{selection.text}</p>
      {simplify.state.kind === 'idle' ? (
        <div className="chat-selection-levels" role="menu" aria-label="Simplify">
          {LEVELS.map((levelOption) => (
            <button
              key={levelOption.level}
              type="button"
              role="menuitem"
              onClick={() => void simplify.run(levelOption.level)}
            >
              <b>{levelOption.label}</b>
              <span>{levelOption.hint}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="chat-selection-simplified">
          <SimplifiedView state={simplify.state} onClose={onClose} onLevel={simplify.run} />
        </div>
      )}
      <button type="button" className="chat-selection-switch" onClick={onReply}>
        <PaneIcon name="reply" />
        <span>Reply to this instead</span>
      </button>
    </>
  );
};
