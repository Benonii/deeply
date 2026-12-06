import { PaneIcon } from './PaneIcon';

interface DisabledChatComposerProps {
  placeholder?: string;
}

export const DisabledChatComposer = ({ placeholder }: DisabledChatComposerProps) => (
  <div className="chat-composer" aria-hidden>
    <div className="chat-composer-box">
      <div className="chat-input-field">
        <textarea className="chat-input" rows={1} placeholder={placeholder} disabled tabIndex={-1} />
      </div>
      <button type="button" className="btn primary chat-send" disabled tabIndex={-1}>
        <PaneIcon name="send" />
      </button>
    </div>
    <div className="chat-composer-tools">
      <button type="button" className="chat-image-add" disabled tabIndex={-1}>
        <PaneIcon name="plus" />
      </button>
      <button type="button" className="chat-image-add" disabled tabIndex={-1}>
        <PaneIcon name="microphone" />
      </button>
    </div>
  </div>
);
