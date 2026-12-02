export const ChatCrashed = () => (
  <div className="chat-column chat-signed-out">
    <h1 className="chat-welcome-head">This page hit an error.</h1>
    <p className="chat-welcome-lede">Your chats and courses are safe. Reload to try again.</p>
    <button className="btn ghost" type="button" onClick={() => window.location.reload()}>
      Reload
    </button>
  </div>
);
