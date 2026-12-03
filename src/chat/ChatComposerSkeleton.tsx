export const ChatComposerSkeleton = () => (
  <div className="chat-composer" aria-hidden>
    <div className="chat-composer-box">
      <span className="chat-input">&nbsp;</span>
      <span className="btn chat-send skel-fill" />
    </div>
    <div className="chat-composer-tools">
      <span className="chat-image-add" />
      <span className="chat-image-add" />
    </div>
  </div>
);
